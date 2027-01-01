import crypto from 'node:crypto';
import express from 'express';
import { config, isImageKitConfigured, isWhatsAppConfigured } from '../config.js';
import { adminDb, FieldValue, isAdminInitialized, Timestamp } from '../firebaseAdmin.js';
import { canAccessLead, requireAuth, requireRole } from '../middleware/auth.js';
import { uploadBufferToImageKit } from '../services/imagekitService.js';
import {
  getUserEffectiveDepartment,
  pickRoundRobinTelecaller,
} from '../services/roundRobin.js';
import {
  createMetaTemplate,
  deleteMetaTemplate,
  downloadIncomingWhatsAppMedia,
  formatDisplayPhone,
  formatFileSize,
  getMetaBillingAnalytics,
  listMetaTemplates,
  normalizeIndianPhone,
  sendWhatsAppMedia,
  sendWhatsAppTemplate,
  sendWhatsAppText,
} from '../services/whatsappService.js';

export const whatsappRouter = express.Router();

function getTodayDateKey() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

const VALID_CATEGORIES = ['Solar', 'RO'];

function normalizeCategory(raw) {
  const clean = String(raw || '').trim().toLowerCase();
  if (clean === 'solar' || clean.includes('solar')) return 'Solar';
  if (clean === 'ro' || /\bro\b/.test(clean) || clean.includes('purifier')) return 'RO';
  return null;
}

function detectCategoryFromIncoming(text, referral) {
  const combined = [
    text || '',
    referral?.headline || '',
    referral?.body || '',
    referral?.source_url || '',
  ]
    .join(' ')
    .toLowerCase();

  if (/solar|panel|inverter|rooftop|on[\s-]?grid|off[\s-]?grid|hybrid|\b\d+\s*kw\b|pm\s*surya|सोलर|पैनल|सूर्य/.test(combined)) {
    return 'Solar';
  }
  if (/\bro\b|purifier|water\s*filter|alkaline|kent|uv\s*uf|commercial\s*ro|water\s*purification|आरओ|आर\.?\s*ओ\.?|वाटर\s*फिल्टर/.test(combined)) {
    return 'RO';
  }
  return null;
}

function isPlaceholderLeadName(name) {
  const clean = String(name || '').trim();
  if (!clean) return true;
  const lower = clean.toLowerCase();
  if (lower === 'whatsapp lead' || lower === 'new contact') return true;
  return !/\p{L}/u.test(clean);
}

function mapWaMediaType(msgType) {
  if (msgType === 'image') return 'image';
  if (msgType === 'video') return 'video';
  if (msgType === 'document') return 'pdf';
  return 'text';
}

// 1. Meta Webhook Verification Handshake
whatsappRouter.get('/webhook', (req, res) => {
  const mode = req.query['hub.mode'];
  const token = req.query['hub.verify_token'];
  const challenge = req.query['hub.challenge'];

  if (mode === 'subscribe' && token === config.whatsapp.verifyToken) {
    return res.status(200).send(String(challenge));
  }
  return res.status(403).send('Forbidden: invalid verify token');
});

function isValidMetaSignature(req) {
  const secret = config.whatsapp.appSecret.trim();
  if (!secret) return true; // Optional until WHATSAPP_APP_SECRET is set
  const header = req.headers['x-hub-signature-256'];
  if (!header || typeof header !== 'string' || !req.rawBody) return false;
  const expected =
    'sha256=' +
    crypto.createHmac('sha256', secret).update(req.rawBody).digest('hex');
  const a = Buffer.from(header);
  const b = Buffer.from(expected);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

// 2. Meta Incoming Messages & Delivery Statuses
whatsappRouter.post('/webhook', async (req, res) => {
  if (!isValidMetaSignature(req)) {
    return res.status(401).send('Invalid webhook signature');
  }

  // Always ACK quickly to avoid Meta webhook retries on slow processing
  res.status(200).send('EVENT_RECEIVED');

  if (!isAdminInitialized() || !adminDb) {
    console.warn('[Webhook] Event ignored — Firebase Admin not initialized.');
    return;
  }

  try {
    const entries = req.body?.entry || [];
    for (const entry of entries) {
      const changes = entry?.changes || [];
      for (const change of changes) {
        if (change?.field !== 'messages') continue;
        const value = change?.value || {};
        const contacts = value.contacts || [];
        const contactNameMap = new Map(
          contacts.map((c) => [normalizeIndianPhone(c.wa_id), c.profile?.name || ''])
        );

        // Delivery status updates (sent / delivered / read / failed)
        const statusRank = { sent: 1, delivered: 2, read: 3 };
        const statuses = value.statuses || [];
        for (const st of statuses) {
          const wamid = st?.id;
          const status = st?.status;
          const recipientPhone = normalizeIndianPhone(st?.recipient_id);
          if (
            !wamid ||
            !(statusRank[status] || status === 'failed') ||
            !recipientPhone
          ) {
            continue;
          }
          const leadSnap = await adminDb
            .collection('leads')
            .where('phoneNormalized', '==', recipientPhone)
            .limit(1)
            .get();
          if (leadSnap.empty) continue;
          const leadDoc = leadSnap.docs[0];
          const leadInfo = leadDoc.data();

          const errObj = Array.isArray(st?.errors) ? st.errors[0] : null;
          const errCode = errObj?.code;
          const errReason =
            status === 'failed'
              ? errCode === 131047
                ? '24h window closed — send an approved Template instead.'
                : errObj?.error_data?.details ||
                  errObj?.message ||
                  errObj?.title ||
                  `Delivery failed by Meta${errCode ? ` (#${errCode})` : ''}`
              : null;

          const msgRef = leadDoc.ref.collection('messages').doc(wamid);
          let msgDoc = await msgRef.get();
          if (!msgDoc.exists) {
            // Ultra-fast Meta status webhook can arrive before outbound batch commit settles
            await new Promise((resolve) => setTimeout(resolve, 250));
            msgDoc = await msgRef.get();
          }
          const latestLeadDoc = await leadDoc.ref.get();
          const latestLeadInfo = latestLeadDoc.exists ? latestLeadDoc.data() : leadInfo;

          if (msgDoc.exists) {
            if (status === 'failed') {
              await msgRef.update({
                deliveryStatus: 'failed',
                deliveryError: errReason,
              });
            } else {
              const curRank = statusRank[msgDoc.data()?.deliveryStatus] || 0;
              if (statusRank[status] >= curRank) {
                await msgRef.update({ deliveryStatus: status, deliveryError: null });
              }
            }
          }
          if (latestLeadInfo?.lastMessageWamid === wamid) {
            if (status === 'failed') {
              await leadDoc.ref.update({ lastMessageDeliveryStatus: 'failed' });
            } else {
              const curLeadRank = statusRank[latestLeadInfo?.lastMessageDeliveryStatus] || 0;
              if (statusRank[status] >= curLeadRank) {
                await leadDoc.ref.update({ lastMessageDeliveryStatus: status });
              }
            }
          }
          if (status === 'failed') {
            console.warn(
              `[Webhook] Message failed (${wamid}) -> ${recipientPhone}: ${errReason}`
            );
            await leadDoc.ref.collection('timeline').add({
              type: 'whatsapp_out',
              title: 'WhatsApp Delivery Failed',
              description: errReason,
              actor: 'Meta Cloud API',
              actorId: 'system',
              createdAt: FieldValue.serverTimestamp(),
            });
          }
        }

        // Incoming messages
        const messages = value.messages || [];
        for (const msg of messages) {
          const fromRaw = msg?.from;
          const phoneNormalized = normalizeIndianPhone(fromRaw);
          const wamid = msg?.id;
          if (!phoneNormalized || !wamid) continue;

          const waProfileName = String(contactNameMap.get(phoneNormalized) || '').trim();
          const profileName =
            waProfileName || formatDisplayPhone(fromRaw) || 'WhatsApp Lead';
          const leadQuery = await adminDb
            .collection('leads')
            .where('phoneNormalized', '==', phoneNormalized)
            .limit(1)
            .get();

          let leadRef;
          let leadData;

          const detectedCategory = detectCategoryFromIncoming(
            msg?.type === 'text'
              ? msg.text?.body
              : msg?.[msg?.type]?.caption || msg?.button?.text || '',
            msg?.referral
          );

          if (leadQuery.empty) {
            const owner = await pickRoundRobinTelecaller(detectedCategory);
            leadRef = adminDb.collection('leads').doc();
            leadData = {
              name: profileName,
              phone: formatDisplayPhone(fromRaw),
              phoneNormalized,
              company: '',
              city: '',
              category: detectedCategory,
              source: msg?.referral?.source_type === 'ad' ? 'WhatsApp Ad' : 'WhatsApp',
              status: 'New',
              assignedToId: owner.uid,
              assignedToName: owner.name,
              managerId: owner.managerId,
              unreadCount: 0,
              lastMessagePreview: '',
              lastActivityAt: FieldValue.serverTimestamp(),
              createdAt: FieldValue.serverTimestamp(),
              createdDateKey: getTodayDateKey(),
              convertedAt: null,
              lostReason: null,
              nextFollowUp: null,
              nextFollowUpAt: null,
              tags: [
                ...(msg?.referral?.source_type === 'ad' ? ['Ad Lead'] : []),
                ...(detectedCategory ? [detectedCategory] : []),
              ],
              // Future AI Chatbot fields
              aiEnabled: false,
              aiHandoffReason: null,
              lastCustomerMsgAt: FieldValue.serverTimestamp(),
            };
            await leadRef.set(leadData);
            await leadRef.collection('timeline').add({
              type: 'assigned',
              title: detectedCategory
                ? `Auto-Assigned (${detectedCategory} Round-Robin)`
                : 'Lead Auto-Assigned (Round-Robin)',
              description: detectedCategory
                ? `New ${detectedCategory} WhatsApp enquiry assigned to ${owner.name}.`
                : `New WhatsApp enquiry assigned to ${owner.name}.`,
              actor: 'Prigo Round-Robin',
              actorId: 'system',
              createdAt: FieldValue.serverTimestamp(),
            });
          } else {
            leadRef = leadQuery.docs[0].ref;
            leadData = leadQuery.docs[0].data();
          }

          // Idempotency guard: if this wamid already exists, skip duplicate webhook
          const msgRef = leadRef.collection('messages').doc(wamid);
          const existingMsg = await msgRef.get();
          if (existingMsg.exists) continue;

          const msgType = mapWaMediaType(msg?.type);
          let text = '';
          let attachment = null;

          if (msg?.type === 'text') {
            text = msg.text?.body || '';
          } else if (['image', 'video', 'document'].includes(msg?.type)) {
            const mediaObj = msg[msg.type] || {};
            text = mediaObj.caption || '';
            const originalName =
              mediaObj.filename || `${msgType}-${wamid.slice(-6)}${msgType === 'pdf' ? '.pdf' : ''}`;
            const mediaId = mediaObj.id;

            if (mediaId && isWhatsAppConfigured() && isImageKitConfigured()) {
              try {
                const downloaded = await downloadIncomingWhatsAppMedia(mediaId);
                const uploaded = await uploadBufferToImageKit({
                  buffer: downloaded.buffer,
                  fileName: originalName,
                  folder: `/prigo-crm/incoming/${leadRef.id}`,
                  mimeType: downloaded.mimeType,
                });
                if (uploaded) {
                  attachment = {
                    id: uploaded.fileId,
                    type: msgType,
                    name: uploaded.name,
                    size: formatFileSize(uploaded.size),
                    url: uploaded.url,
                    mimeType: uploaded.mimeType,
                    fileId: uploaded.fileId,
                  };
                }
              } catch (mediaErr) {
                console.error('[Webhook] Media transfer to ImageKit failed:', mediaErr);
                attachment = {
                  id: mediaId,
                  type: msgType,
                  name: originalName,
                  size: 'Pending',
                  url: '',
                  mimeType: mediaObj.mime_type || 'application/octet-stream',
                };
              }
            } else {
              attachment = {
                id: mediaId || `wa-${Date.now()}`,
                type: msgType,
                name: originalName,
                size: 'External',
                url: '',
                mimeType: mediaObj.mime_type || 'application/octet-stream',
              };
            }
          } else if (msg?.type === 'button') {
            text = msg.button?.text || '';
          } else if (msg?.type === 'interactive') {
            text =
              msg.interactive?.button_reply?.title ||
              msg.interactive?.list_reply?.title ||
              '[Interactive reply]';
          } else {
            text = `[${msg?.type || 'message'} received]`;
          }

          const preview =
            text.trim() ||
            (attachment ? `Sent ${attachment.type}: ${attachment.name}` : 'New message');

          const shouldUpdateLeadName =
            Boolean(waProfileName) && isPlaceholderLeadName(leadData.name);
          const effectiveLeadName = shouldUpdateLeadName
            ? waProfileName
            : leadData.name || profileName;

          await msgRef.set({
            sender: 'customer',
            senderId: null,
            senderName: effectiveLeadName,
            type: msgType,
            text: text || null,
            attachment,
            wamid,
            deliveryStatus: 'delivered',
            createdAt: Timestamp.fromMillis(
              msg?.timestamp ? Number(msg.timestamp) * 1000 : Date.now()
            ),
          });

          const leadUpdate = {
            ...(shouldUpdateLeadName ? { name: waProfileName } : {}),
            unreadCount: FieldValue.increment(1),
            lastMessagePreview: preview.slice(0, 120),
            lastMessageSender: 'customer',
            lastMessageDeliveryStatus: null,
            lastMessageWamid: wamid,
            lastActivityAt: FieldValue.serverTimestamp(),
            lastCustomerMsgAt: FieldValue.serverTimestamp(),
          };

          // If a previously unclassified "New" lead reveals Solar/RO in a follow-up message,
          // tag its category and route it to that department's Round-Robin pool if owner differs.
          let autoRoutedNote = null;
          if (!leadData.category && detectedCategory) {
            leadUpdate.category = detectedCategory;
            leadUpdate.tags = FieldValue.arrayUnion(detectedCategory);
            if (leadData.status === 'New') {
              const currentOwnerDept = await getUserEffectiveDepartment(
                leadData.assignedToId
              );
              if (currentOwnerDept !== detectedCategory) {
                const nextOwner = await pickRoundRobinTelecaller(detectedCategory);
                if (nextOwner.uid !== 'unassigned' && nextOwner.uid !== leadData.assignedToId) {
                  const prevOwnerName = leadData.assignedToName || 'Previous Owner';
                  leadUpdate.assignedToId = nextOwner.uid;
                  leadUpdate.assignedToName = nextOwner.name;
                  leadUpdate.managerId = nextOwner.managerId;
                  autoRoutedNote = {
                    from: prevOwnerName,
                    to: nextOwner.name,
                    dept: detectedCategory,
                  };
                }
              }
            }
          }

          await leadRef.update(leadUpdate);

          if (autoRoutedNote) {
            await leadRef.collection('timeline').add({
              type: 'reassigned',
              title: `Auto-Routed to ${autoRoutedNote.dept} Team`,
              description: `Customer mentioned ${autoRoutedNote.dept}. Reassigned from ${autoRoutedNote.from} to ${autoRoutedNote.to} (Round-Robin).`,
              actor: 'Prigo Round-Robin',
              actorId: 'system',
              createdAt: FieldValue.serverTimestamp(),
            });
          }

          await leadRef.collection('timeline').add({
            type: 'whatsapp_in',
            title:
              msgType === 'text'
                ? 'Customer WhatsApp Message'
                : `Customer Sent ${msgType.toUpperCase()}`,
            description: preview.slice(0, 300),
            actor: effectiveLeadName,
            actorId: 'customer',
            createdAt: FieldValue.serverTimestamp(),
          });

          // Phase 2 AI Chatbot hook:
          // if (leadData.aiEnabled) { await handleAiReply({ leadRef, leadData, messageText: text }); }
        }
      }
    }
  } catch (err) {
    console.error('[Webhook] Processing error:', err);
  }
});

// 3. Authenticated Outbound Send (Text / Image / Video / PDF / Approved Meta Template)
whatsappRouter.post('/send', requireAuth, async (req, res) => {
  try {
    const {
      leadId,
      text = '',
      attachment = null,
      template = null,
      appendSignature = false,
      signatureText = '',
    } = req.body || {};

    const templateName = String(template?.name || '').trim();

    if (!leadId || (!String(text).trim() && !attachment && !templateName)) {
      return res
        .status(400)
        .json({ error: 'leadId and message text, attachment, or approved template are required' });
    }

    const leadRef = adminDb.collection('leads').doc(String(leadId));
    const leadSnap = await leadRef.get();
    if (!leadSnap.exists) {
      return res.status(404).json({ error: 'Lead not found' });
    }

    const leadData = leadSnap.data();
    if (!canAccessLead(req.crmUser, leadData)) {
      return res.status(403).json({ error: 'You are not allowed to reply to this lead' });
    }

    const cleanText = String(text).trim();
    const finalText =
      cleanText && appendSignature && String(signatureText).trim()
        ? `${cleanText}\n${String(signatureText).trim()}`
        : cleanText;

    const actorLabel =
      req.crmUser.role === 'admin'
        ? `${req.crmUser.name} (Admin)`
        : req.crmUser.role === 'manager'
          ? `${req.crmUser.name} (Manager)`
          : req.crmUser.name;

    let wamid = `local-${Date.now()}`;
    let deliveredViaMeta = false;
    let savedText = finalText;
    let msgType = attachment?.type || 'text';
    let timelineTitle = attachment
      ? `WhatsApp ${attachment.type.toUpperCase()} Sent`
      : 'WhatsApp Reply Sent';

    if (templateName) {
      if (!isWhatsAppConfigured()) {
        return res.status(400).json({ error: 'WhatsApp Cloud API is not configured' });
      }
      const savedLeadName = !isPlaceholderLeadName(leadData.name)
        ? String(leadData.name).trim()
        : '';
      const rawParams = Array.isArray(template?.bodyParams)
        ? template.bodyParams.map((v) => String(v || '').trim()).filter(Boolean)
        : [];
      const expectedVars = Number(template?.variableCount || 0);
      const resolvedParams =
        rawParams.length > 0
          ? rawParams.map((v, idx) =>
              idx === 0 && v.toLowerCase() === 'customer' && savedLeadName
                ? savedLeadName
                : v
            )
          : expectedVars > 0
            ? [savedLeadName || 'Customer']
            : [];

      const result = await sendWhatsAppTemplate({
        to: leadData.phoneNormalized || leadData.phone,
        templateName,
        languageCode: String(template?.languageCode || 'en_US').trim() || 'en_US',
        bodyParams: resolvedParams,
      });
      wamid = result.wamid;
      deliveredViaMeta = true;
      msgType = 'text';
      const tplPreview = String(template?.previewText || '').trim();
      savedText = tplPreview
        ? tplPreview.replace(/\{\{1\}\}/g, resolvedParams[0] || savedLeadName || 'Customer')
        : resolvedParams.length > 0
          ? `[Template: ${templateName}] ${resolvedParams.join(' • ')}`
          : `[Template: ${templateName}]`;
      timelineTitle = `Template Sent: ${templateName}`;
    } else if (isWhatsAppConfigured()) {
      if (attachment?.url && ['image', 'video', 'pdf'].includes(attachment.type)) {
        const result = await sendWhatsAppMedia({
          to: leadData.phoneNormalized || leadData.phone,
          type: attachment.type,
          link: attachment.url,
          caption: finalText || undefined,
          filename: attachment.name,
        });
        wamid = result.wamid;
        deliveredViaMeta = true;
      } else if (finalText) {
        const result = await sendWhatsAppText({
          to: leadData.phoneNormalized || leadData.phone,
          text: finalText,
        });
        wamid = result.wamid;
        deliveredViaMeta = true;
      }
    }

    const preview =
      savedText || (attachment ? `Sent ${attachment.type}: ${attachment.name}` : 'Message sent');

    const initialDeliveryStatus = deliveredViaMeta ? 'sent' : 'delivered';
    const sendBatch = adminDb.batch();
    sendBatch.set(leadRef.collection('messages').doc(wamid), {
      sender: 'telecaller',
      senderId: req.crmUser.uid,
      senderName: actorLabel,
      type: msgType,
      text: savedText || null,
      attachment: templateName ? null : attachment || null,
      wamid,
      deliveryStatus: initialDeliveryStatus,
      createdAt: FieldValue.serverTimestamp(),
    });
    sendBatch.update(leadRef, {
      unreadCount: 0,
      lastMessagePreview: preview.slice(0, 120),
      lastMessageSender: 'telecaller',
      lastMessageDeliveryStatus: initialDeliveryStatus,
      lastMessageWamid: wamid,
      lastActivityAt: FieldValue.serverTimestamp(),
      // Auto-pause AI when a human replies
      aiEnabled: false,
    });
    await sendBatch.commit();

    const mediaDesc = !templateName && attachment ? `${attachment.type.toUpperCase()} (${attachment.name})` : '';
    await leadRef.collection('timeline').add({
      type: 'whatsapp_out',
      title: timelineTitle,
      description: [mediaDesc, savedText].filter(Boolean).join(' — ').slice(0, 500),
      actor: actorLabel,
      actorId: req.crmUser.uid,
      createdAt: FieldValue.serverTimestamp(),
    });

    return res.json({
      ok: true,
      wamid,
      deliveredViaMeta,
    });
  } catch (err) {
    console.error('[Send] Error:', err);
    return res.status(500).json({
      error: err instanceof Error ? err.message : 'Failed to send WhatsApp message',
    });
  }
});

// 4. Authenticated Bulk Broadcast (Custom Message / Media / Approved Meta Template)
whatsappRouter.post('/broadcast', requireAuth, async (req, res) => {
  try {
    const {
      leadIds = [],
      text = '',
      attachment = null,
      template = null,
      appendSignature = false,
      signatureText = '',
    } = req.body || {};

    const templateName = String(template?.name || '').trim();

    if (!Array.isArray(leadIds) || leadIds.length === 0) {
      return res.status(400).json({ error: 'Select at least one lead' });
    }
    if (!String(text).trim() && !attachment && !templateName) {
      return res
        .status(400)
        .json({ error: 'Message text, attachment, or approved template is required' });
    }
    if (templateName && !isWhatsAppConfigured()) {
      return res.status(400).json({ error: 'WhatsApp Cloud API is not configured' });
    }

    const actorLabel =
      req.crmUser.role === 'admin'
        ? `${req.crmUser.name} (Admin)`
        : req.crmUser.role === 'manager'
          ? `${req.crmUser.name} (Manager)`
          : req.crmUser.name;

    let sentCount = 0;
    const failed = [];

    for (const leadId of leadIds.slice(0, 100)) {
      try {
        const leadRef = adminDb.collection('leads').doc(String(leadId));
        const leadSnap = await leadRef.get();
        if (!leadSnap.exists) {
          failed.push({ leadId, reason: 'Not found' });
          continue;
        }
        const leadData = leadSnap.data();
        if (!canAccessLead(req.crmUser, leadData)) {
          failed.push({ leadId, reason: 'Unauthorized' });
          continue;
        }

        const savedLeadName = !isPlaceholderLeadName(leadData.name)
          ? String(leadData.name).trim()
          : '';
        const firstName =
          savedLeadName.split(/\s+/)[0] || savedLeadName || 'Customer';
        const personalized = String(text)
          .trim()
          .replace(/\{\{\s*name\s*\}\}/gi, firstName);
        const finalText =
          personalized && appendSignature && String(signatureText).trim()
            ? `${personalized}\n${String(signatureText).trim()}`
            : personalized;

        let wamid = `bcast-${Date.now()}-${leadId}`;
        let deliveredViaMeta = false;
        let savedText = finalText;
        let msgType = attachment?.type || 'text';
        let timelineTitle = attachment
          ? `Broadcast ${attachment.type.toUpperCase()} Sent`
          : 'Broadcast Message Sent';

        if (templateName) {
          const expectedVars = Number(template?.variableCount || 0);
          const autoPersonalize = template?.autoPersonalize !== false;
          const rawParams = Array.isArray(template?.bodyParams)
            ? template.bodyParams.map((v) => String(v || '').trim()).filter(Boolean)
            : [];
          const fallbackVar = rawParams[0] || 'Customer';
          const resolvedParams =
            expectedVars > 0 || rawParams.length > 0
              ? [
                  autoPersonalize
                    ? savedLeadName || fallbackVar
                    : fallbackVar,
                  ...rawParams.slice(1),
                ]
              : [];

          const result = await sendWhatsAppTemplate({
            to: leadData.phoneNormalized || leadData.phone,
            templateName,
            languageCode: String(template?.languageCode || 'en_US').trim() || 'en_US',
            bodyParams: resolvedParams,
          });
          wamid = result.wamid;
          deliveredViaMeta = true;
          msgType = 'text';
          const tplPreview = String(template?.previewText || '').trim();
          savedText = tplPreview
            ? tplPreview.replace(/\{\{1\}\}/g, resolvedParams[0] || savedLeadName || 'Customer')
            : resolvedParams.length > 0
              ? `[Template: ${templateName}] ${resolvedParams.join(' • ')}`
              : `[Template: ${templateName}]`;
          timelineTitle = `Broadcast Template: ${templateName}`;
        } else if (isWhatsAppConfigured()) {
          if (attachment?.url && ['image', 'video', 'pdf'].includes(attachment.type)) {
            const result = await sendWhatsAppMedia({
              to: leadData.phoneNormalized || leadData.phone,
              type: attachment.type,
              link: attachment.url,
              caption: finalText || undefined,
              filename: attachment.name,
            });
            wamid = result.wamid;
            deliveredViaMeta = true;
          } else if (finalText) {
            const result = await sendWhatsAppText({
              to: leadData.phoneNormalized || leadData.phone,
              text: finalText,
            });
            wamid = result.wamid;
            deliveredViaMeta = true;
          }
        }

        const preview =
          savedText || (attachment ? `Sent ${attachment.type}: ${attachment.name}` : 'Broadcast sent');

        const initialDeliveryStatus = deliveredViaMeta ? 'sent' : 'delivered';
        const bcastBatch = adminDb.batch();
        bcastBatch.set(leadRef.collection('messages').doc(wamid), {
          sender: 'telecaller',
          senderId: req.crmUser.uid,
          senderName: actorLabel,
          type: msgType,
          text: savedText || null,
          attachment: templateName ? null : attachment || null,
          wamid,
          deliveryStatus: initialDeliveryStatus,
          createdAt: FieldValue.serverTimestamp(),
        });
        bcastBatch.update(leadRef, {
          unreadCount: 0,
          lastMessagePreview: preview.slice(0, 120),
          lastMessageSender: 'telecaller',
          lastMessageDeliveryStatus: initialDeliveryStatus,
          lastMessageWamid: wamid,
          lastActivityAt: FieldValue.serverTimestamp(),
          aiEnabled: false,
        });
        await bcastBatch.commit();

        await leadRef.collection('timeline').add({
          type: 'whatsapp_out',
          title: timelineTitle,
          description: [
            !templateName && attachment ? `${attachment.type.toUpperCase()} (${attachment.name})` : '',
            savedText,
          ]
            .filter(Boolean)
            .join(' — ')
            .slice(0, 500),
          actor: actorLabel,
          actorId: req.crmUser.uid,
          createdAt: FieldValue.serverTimestamp(),
        });

        sentCount++;
      } catch (itemErr) {
        failed.push({
          leadId,
          reason: itemErr instanceof Error ? itemErr.message : 'Send failed',
        });
      }
    }

    return res.json({ ok: true, sentCount, failed });
  } catch (err) {
    console.error('[Broadcast] Error:', err);
    return res.status(500).json({
      error: err instanceof Error ? err.message : 'Broadcast failed',
    });
  }
});

// 5. Start a New Chat / Outbound Lead (Template, Normal Text, or Save Only)
whatsappRouter.post('/start-chat', requireAuth, async (req, res) => {
  try {
    const {
      name = '',
      phone = '',
      city = '',
      category = null,
      assignToId = '',
      mode = 'template',
      templateName = 'hello_world',
      languageCode = 'en_US',
      bodyParams = [],
      text = '',
    } = req.body || {};

    const cleanCategory = VALID_CATEGORIES.includes(category)
      ? category
      : normalizeCategory(category);

    const cleanDigits = String(phone || '').replace(/\D/g, '');
    if (cleanDigits.length < 10 || cleanDigits.length > 15) {
      return res.status(400).json({ error: 'Enter a valid phone number (10 digits or with country code)' });
    }

    const phoneNormalized = normalizeIndianPhone(cleanDigits);
    const recipientTo = cleanDigits.length === 10 ? `91${cleanDigits}` : cleanDigits;
    const displayPhone =
      cleanDigits.length === 10
        ? formatDisplayPhone(cleanDigits)
        : `+${cleanDigits}`;

    const leadQuery = await adminDb
      .collection('leads')
      .where('phoneNormalized', '==', phoneNormalized)
      .limit(1)
      .get();

    const actorLabel =
      req.crmUser.role === 'admin'
        ? `${req.crmUser.name} (Admin)`
        : req.crmUser.role === 'manager'
          ? `${req.crmUser.name} (Manager)`
          : req.crmUser.name;

    let leadRef;
    let leadData;
    let isNew = false;

    if (!leadQuery.empty) {
      leadRef = leadQuery.docs[0].ref;
      leadData = leadQuery.docs[0].data();
      if (!canAccessLead(req.crmUser, leadData)) {
        return res.status(403).json({
          error: `This number already exists under ${leadData.assignedToName || 'another team'}.`,
        });
      }
    } else {
      isNew = true;
      let owner = {
        uid: req.crmUser.uid,
        name: req.crmUser.name || 'Owner',
        managerId: req.crmUser.role === 'manager' ? req.crmUser.uid : req.crmUser.managerId ?? null,
      };

      if (
        assignToId &&
        String(assignToId) !== req.crmUser.uid &&
        (req.crmUser.role === 'admin' || req.crmUser.role === 'manager')
      ) {
        const assigneeSnap = await adminDb.collection('users').doc(String(assignToId)).get();
        if (assigneeSnap.exists) {
          const a = assigneeSnap.data();
          if (
            req.crmUser.role === 'admin' ||
            (req.crmUser.role === 'manager' && a.managerId === req.crmUser.uid)
          ) {
            owner = {
              uid: assigneeSnap.id,
              name: a.name || 'Telecaller',
              managerId: a.role === 'manager' ? assigneeSnap.id : a.managerId ?? null,
            };
          }
        }
      }

      leadRef = adminDb.collection('leads').doc();
      leadData = {
        name: String(name || '').trim() || displayPhone,
        phone: displayPhone,
        phoneNormalized,
        company: '',
        city: String(city || '').trim(),
        category: cleanCategory,
        source: 'WhatsApp',
        status: 'New',
        assignedToId: owner.uid,
        assignedToName: owner.name,
        managerId: owner.managerId,
        unreadCount: 0,
        lastMessagePreview: 'New chat created',
        lastActivityAt: FieldValue.serverTimestamp(),
        createdAt: FieldValue.serverTimestamp(),
        createdDateKey: getTodayDateKey(),
        convertedAt: null,
        lostReason: null,
        nextFollowUp: null,
        nextFollowUpAt: null,
        tags: cleanCategory ? [cleanCategory] : [],
        aiEnabled: false,
        aiHandoffReason: null,
        lastCustomerMsgAt: null,
      };
      await leadRef.set(leadData);
      await leadRef.collection('timeline').add({
        type: 'assigned',
        title: 'New Outbound Chat Created',
        description: `Lead created manually and assigned to ${owner.name}.`,
        actor: actorLabel,
        actorId: req.crmUser.uid,
        createdAt: FieldValue.serverTimestamp(),
      });
    }

    let wamid = null;
    let deliveredViaMeta = false;
    let messagePreview = '';

    if (mode === 'template' && String(templateName || '').trim()) {
      const cleanTemplate = String(templateName).trim();
      const rawParams = Array.isArray(bodyParams)
        ? bodyParams.map((v) => String(v || '').trim()).filter(Boolean)
        : [];
      const savedLeadName = !isPlaceholderLeadName(leadData.name)
        ? String(leadData.name).trim()
        : '';
      const resolvedParams =
        rawParams.length > 0
          ? rawParams.map((v, idx) =>
              idx === 0 && v.toLowerCase() === 'customer' && savedLeadName
                ? savedLeadName
                : v
            )
          : [];

      const result = await sendWhatsAppTemplate({
        to: recipientTo,
        templateName: cleanTemplate,
        languageCode: String(languageCode || 'en_US').trim(),
        bodyParams: resolvedParams,
      });
      wamid = result.wamid;
      deliveredViaMeta = true;
      const paramList = resolvedParams;
      messagePreview =
        paramList.length > 0
          ? `[Template: ${cleanTemplate}] ${paramList.join(' • ')}`
          : `[Template: ${cleanTemplate}]`;

      const tplBatch = adminDb.batch();
      tplBatch.set(leadRef.collection('messages').doc(wamid), {
        sender: 'telecaller',
        senderId: req.crmUser.uid,
        senderName: actorLabel,
        type: 'text',
        text: messagePreview,
        attachment: null,
        wamid,
        deliveryStatus: 'sent',
        createdAt: FieldValue.serverTimestamp(),
      });
      tplBatch.update(leadRef, {
        lastMessagePreview: messagePreview.slice(0, 120),
        lastMessageSender: 'telecaller',
        lastMessageDeliveryStatus: 'sent',
        lastMessageWamid: wamid,
        lastActivityAt: FieldValue.serverTimestamp(),
        unreadCount: 0,
      });
      await tplBatch.commit();
      await leadRef.collection('timeline').add({
        type: 'whatsapp_out',
        title: `Template Sent: ${cleanTemplate}`,
        description: messagePreview.slice(0, 300),
        actor: actorLabel,
        actorId: req.crmUser.uid,
        createdAt: FieldValue.serverTimestamp(),
      });
    } else if (mode === 'text' && String(text || '').trim()) {
      const cleanText = String(text).trim();
      const result = await sendWhatsAppText({
        to: recipientTo,
        text: cleanText,
      });
      wamid = result.wamid;
      deliveredViaMeta = true;
      messagePreview = cleanText;

      const txtBatch = adminDb.batch();
      txtBatch.set(leadRef.collection('messages').doc(wamid), {
        sender: 'telecaller',
        senderId: req.crmUser.uid,
        senderName: actorLabel,
        type: 'text',
        text: cleanText,
        attachment: null,
        wamid,
        deliveryStatus: 'sent',
        createdAt: FieldValue.serverTimestamp(),
      });
      txtBatch.update(leadRef, {
        lastMessagePreview: cleanText.slice(0, 120),
        lastMessageSender: 'telecaller',
        lastMessageDeliveryStatus: 'sent',
        lastMessageWamid: wamid,
        lastActivityAt: FieldValue.serverTimestamp(),
        unreadCount: 0,
      });
      await txtBatch.commit();
      await leadRef.collection('timeline').add({
        type: 'whatsapp_out',
        title: 'WhatsApp Message Sent',
        description: cleanText.slice(0, 300),
        actor: actorLabel,
        actorId: req.crmUser.uid,
        createdAt: FieldValue.serverTimestamp(),
      });
    }

    return res.json({
      ok: true,
      leadId: leadRef.id,
      isNew,
      wamid,
      deliveredViaMeta,
    });
  } catch (err) {
    console.error('[StartChat] Error:', err);
    return res.status(500).json({
      error: err instanceof Error ? err.message : 'Failed to start chat',
    });
  }
});

// 6. Meta WhatsApp Message Templates Management (list for all roles; create/delete for Admin)
whatsappRouter.get('/templates', requireAuth, async (req, res) => {
  try {
    const status = req.query.status ? String(req.query.status) : undefined;
    const templates = await listMetaTemplates({ status });
    return res.json({ ok: true, templates });
  } catch (err) {
    console.error('[MetaTemplates:List] Error:', err);
    return res.status(500).json({
      error: err instanceof Error ? err.message : 'Failed to load Meta templates',
    });
  }
});

whatsappRouter.post('/templates', requireAuth, requireRole('admin'), async (req, res) => {
  try {
    const {
      name,
      category = 'MARKETING',
      language = 'en_US',
      headerText = '',
      bodyText = '',
      footerText = '',
      sampleValues = [],
    } = req.body || {};

    const created = await createMetaTemplate({
      name,
      category,
      language,
      headerText,
      bodyText,
      footerText,
      sampleValues,
    });
    return res.status(201).json({ ok: true, template: created });
  } catch (err) {
    console.error('[MetaTemplates:Create] Error:', err);
    return res.status(400).json({
      error: err instanceof Error ? err.message : 'Failed to submit template to Meta',
    });
  }
});

whatsappRouter.delete('/templates/:name', requireAuth, requireRole('admin'), async (req, res) => {
  try {
    const hsmId = req.query.hsmId ? String(req.query.hsmId) : undefined;
    const result = await deleteMetaTemplate({
      name: String(req.params.name || ''),
      hsmId,
    });
    return res.json(result);
  } catch (err) {
    console.error('[MetaTemplates:Delete] Error:', err);
    return res.status(400).json({
      error: err instanceof Error ? err.message : 'Failed to delete Meta template',
    });
  }
});

// 7. WhatsApp Billing Analytics (Real Meta spend + backend-only manual recharge ledger)
const META_BILLING_URL =
  'https://business.facebook.com/latest/billing_hub/accounts/details/?asset_id=1047994277733655&business_id=2463176240876924&payment_account_id=2197108710901766&placement=BILLING_HUB&payment_method_id=';

whatsappRouter.get('/billing', requireAuth, requireRole('admin'), async (_req, res) => {
  try {
    const ledgerSnap = await adminDb
      .collection('wallet_ledger')
      .orderBy('createdAt', 'desc')
      .limit(20)
      .get();

    const topups = ledgerSnap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        amount: Number(data.amount || 0),
        note: data.note || '',
        createdBy: data.createdByName || 'Admin',
        createdAt: data.createdAt?.toDate?.()?.toISOString?.() || null,
        tsUnix: data.createdAt?.toMillis?.()
          ? Math.floor(data.createdAt.toMillis() / 1000)
          : null,
      };
    });

    const totalToppedUp =
      Math.round(topups.reduce((sum, item) => sum + item.amount, 0) * 100) / 100;

    // Fetch last 30 days analytics for live spend card
    const analytics30d = await getMetaBillingAnalytics();

    // If recharges were logged, also compute tracked spend since earliest logged topup
    const validTs = topups.map((t) => t.tsUnix).filter((v) => typeof v === 'number');
    let trackedSpend = analytics30d.totalCost;
    if (validTs.length > 0) {
      const earliestTopupDay = Math.min(...validTs) - 86400;
      const thirtyDaysAgo = Math.floor(Date.now() / 1000) - 30 * 86400;
      if (earliestTopupDay < thirtyDaysAgo) {
        const lifetimeAnalytics = await getMetaBillingAnalytics({
          startUnix: earliestTopupDay,
        });
        trackedSpend = lifetimeAnalytics.totalCost;
      }
    }

    const estimatedBalance =
      totalToppedUp > 0
        ? Math.round((totalToppedUp - trackedSpend) * 100) / 100
        : null;

    return res.json({
      ok: true,
      metaBillingUrl: META_BILLING_URL,
      analytics: analytics30d,
      wallet: {
        totalToppedUp,
        trackedSpend: Math.round(trackedSpend * 100) / 100,
        estimatedBalance,
        topups: topups.map(({ tsUnix: _ts, ...rest }) => rest),
      },
    });
  } catch (err) {
    console.error('[Billing] Error:', err);
    return res.status(500).json({
      error: err instanceof Error ? err.message : 'Failed to load Meta billing analytics',
    });
  }
});

whatsappRouter.post('/wallet/topup', requireAuth, requireRole('admin'), async (req, res) => {
  try {
    const amount = Number(req.body?.amount);
    const note = String(req.body?.note || '').trim().slice(0, 120);
    if (!Number.isFinite(amount) || amount <= 0 || amount > 1000000) {
      return res.status(400).json({ error: 'Enter a valid recharge amount between ₹1 and ₹10,00,000' });
    }
    const cleanAmount = Math.round(amount * 100) / 100;
    const ref = await adminDb.collection('wallet_ledger').add({
      amount: cleanAmount,
      note: note || 'Meta Billing Hub recharge',
      createdByUid: req.crmUser.uid,
      createdByName: req.crmUser.name || 'Admin',
      createdAt: FieldValue.serverTimestamp(),
    });
    return res.status(201).json({ ok: true, id: ref.id, amount: cleanAmount });
  } catch (err) {
    console.error('[WalletTopup] Error:', err);
    return res.status(500).json({
      error: err instanceof Error ? err.message : 'Failed to record recharge',
    });
  }
});

whatsappRouter.delete('/wallet/topup/:id', requireAuth, requireRole('admin'), async (req, res) => {
  try {
    const id = String(req.params.id || '').trim();
    if (!id) return res.status(400).json({ error: 'Entry ID required' });
    await adminDb.collection('wallet_ledger').doc(id).delete();
    return res.json({ ok: true });
  } catch (err) {
    console.error('[WalletTopup:Delete] Error:', err);
    return res.status(500).json({
      error: err instanceof Error ? err.message : 'Failed to delete recharge entry',
    });
  }
});
