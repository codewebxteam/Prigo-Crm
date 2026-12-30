import crypto from 'node:crypto';
import express from 'express';
import { config, isImageKitConfigured, isWhatsAppConfigured } from '../config.js';
import { adminDb, FieldValue, isAdminInitialized, Timestamp } from '../firebaseAdmin.js';
import { canAccessLead, requireAuth } from '../middleware/auth.js';
import { uploadBufferToImageKit } from '../services/imagekitService.js';
import { pickRoundRobinTelecaller } from '../services/roundRobin.js';
import {
  downloadIncomingWhatsAppMedia,
  formatDisplayPhone,
  formatFileSize,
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

const VALID_CATEGORIES = ['Solar', 'RO', 'Water Plant'];

function normalizeCategory(raw) {
  const clean = String(raw || '').trim().toLowerCase();
  if (clean === 'solar') return 'Solar';
  if (clean === 'ro') return 'RO';
  if (clean === 'water plant' || clean === 'waterplant') return 'Water Plant';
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

  // Check more specific "water plant" first before "ro"
  if (/water\s*plant|mineral\s*water|bottling\s*plant|commercial\s*ro\s*plant|stp|etp|wtp|lph/.test(combined)) {
    return 'Water Plant';
  }
  if (/solar|panel|inverter|rooftop|on[\s-]?grid|off[\s-]?grid|hybrid|\b\d+\s*kw\b|pm\s*surya/.test(combined)) {
    return 'Solar';
  }
  if (/\bro\b|purifier|water\s*filter|alkaline|kent|uv\s*uf|domestic\s*ro/.test(combined)) {
    return 'RO';
  }
  return null;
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

        // Delivery status updates (sent / delivered / read)
        const statuses = value.statuses || [];
        for (const st of statuses) {
          const wamid = st?.id;
          const status = st?.status;
          const recipientPhone = normalizeIndianPhone(st?.recipient_id);
          if (!wamid || !['sent', 'delivered', 'read'].includes(status) || !recipientPhone) {
            continue;
          }
          const leadSnap = await adminDb
            .collection('leads')
            .where('phoneNormalized', '==', recipientPhone)
            .limit(1)
            .get();
          if (leadSnap.empty) continue;
          const msgRef = leadSnap.docs[0].ref.collection('messages').doc(wamid);
          const msgDoc = await msgRef.get();
          if (msgDoc.exists) {
            await msgRef.update({ deliveryStatus: status });
          }
        }

        // Incoming messages
        const messages = value.messages || [];
        for (const msg of messages) {
          const fromRaw = msg?.from;
          const phoneNormalized = normalizeIndianPhone(fromRaw);
          const wamid = msg?.id;
          if (!phoneNormalized || !wamid) continue;

          const profileName =
            contactNameMap.get(phoneNormalized) || formatDisplayPhone(fromRaw) || 'WhatsApp Lead';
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
            const owner = await pickRoundRobinTelecaller();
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
              title: 'Lead Auto-Assigned (Round-Robin)',
              description: `New WhatsApp enquiry assigned to ${owner.name}.`,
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

          await msgRef.set({
            sender: 'customer',
            senderId: null,
            senderName: leadData.name || profileName,
            type: msgType,
            text: text || null,
            attachment,
            wamid,
            deliveryStatus: 'delivered',
            createdAt: Timestamp.fromMillis(
              msg?.timestamp ? Number(msg.timestamp) * 1000 : Date.now()
            ),
          });

          await leadRef.update({
            unreadCount: FieldValue.increment(1),
            lastMessagePreview: preview.slice(0, 120),
            lastActivityAt: FieldValue.serverTimestamp(),
            lastCustomerMsgAt: FieldValue.serverTimestamp(),
            ...(!leadData.category && detectedCategory
              ? { category: detectedCategory }
              : {}),
          });

          await leadRef.collection('timeline').add({
            type: 'whatsapp_in',
            title:
              msgType === 'text'
                ? 'Customer WhatsApp Message'
                : `Customer Sent ${msgType.toUpperCase()}`,
            description: preview.slice(0, 300),
            actor: leadData.name || profileName,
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

// 3. Authenticated Outbound Send (Text / Image / Video / PDF via ImageKit URL)
whatsappRouter.post('/send', requireAuth, async (req, res) => {
  try {
    const { leadId, text = '', attachment = null, appendSignature = false, signatureText = '' } =
      req.body || {};

    if (!leadId || (!String(text).trim() && !attachment)) {
      return res.status(400).json({ error: 'leadId and message text or attachment are required' });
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

    if (isWhatsAppConfigured()) {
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

    const msgType = attachment?.type || 'text';
    const preview =
      finalText || (attachment ? `Sent ${attachment.type}: ${attachment.name}` : 'Message sent');

    await leadRef.collection('messages').doc(wamid).set({
      sender: 'telecaller',
      senderId: req.crmUser.uid,
      senderName: actorLabel,
      type: msgType,
      text: finalText || null,
      attachment: attachment || null,
      wamid,
      deliveryStatus: deliveredViaMeta ? 'sent' : 'delivered',
      createdAt: FieldValue.serverTimestamp(),
    });

    await leadRef.update({
      unreadCount: 0,
      lastMessagePreview: preview.slice(0, 120),
      lastActivityAt: FieldValue.serverTimestamp(),
      // Auto-pause AI when a human replies
      aiEnabled: false,
    });

    const mediaDesc = attachment ? `${attachment.type.toUpperCase()} (${attachment.name})` : '';
    await leadRef.collection('timeline').add({
      type: 'whatsapp_out',
      title: attachment
        ? `WhatsApp ${attachment.type.toUpperCase()} Sent`
        : 'WhatsApp Reply Sent',
      description: [mediaDesc, finalText].filter(Boolean).join(' — ').slice(0, 500),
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

// 4. Authenticated Bulk Broadcast
whatsappRouter.post('/broadcast', requireAuth, async (req, res) => {
  try {
    const {
      leadIds = [],
      text = '',
      attachment = null,
      appendSignature = false,
      signatureText = '',
    } = req.body || {};

    if (!Array.isArray(leadIds) || leadIds.length === 0) {
      return res.status(400).json({ error: 'Select at least one lead' });
    }
    if (!String(text).trim() && !attachment) {
      return res.status(400).json({ error: 'Message text or attachment is required' });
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

        const firstName = String(leadData.name || '').trim().split(/\s+/)[0] || leadData.name || '';
        const personalized = String(text)
          .trim()
          .replace(/\{\{\s*name\s*\}\}/gi, firstName);
        const finalText =
          personalized && appendSignature && String(signatureText).trim()
            ? `${personalized}\n${String(signatureText).trim()}`
            : personalized;

        let wamid = `bcast-${Date.now()}-${leadId}`;
        let deliveredViaMeta = false;

        if (isWhatsAppConfigured()) {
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
          finalText || (attachment ? `Sent ${attachment.type}: ${attachment.name}` : 'Broadcast sent');

        await leadRef.collection('messages').doc(wamid).set({
          sender: 'telecaller',
          senderId: req.crmUser.uid,
          senderName: actorLabel,
          type: attachment?.type || 'text',
          text: finalText || null,
          attachment: attachment || null,
          wamid,
          deliveryStatus: deliveredViaMeta ? 'sent' : 'delivered',
          createdAt: FieldValue.serverTimestamp(),
        });

        await leadRef.update({
          unreadCount: 0,
          lastMessagePreview: preview.slice(0, 120),
          lastActivityAt: FieldValue.serverTimestamp(),
          aiEnabled: false,
        });

        await leadRef.collection('timeline').add({
          type: 'whatsapp_out',
          title: attachment
            ? `Broadcast ${attachment.type.toUpperCase()} Sent`
            : 'Broadcast Message Sent',
          description: [
            attachment ? `${attachment.type.toUpperCase()} (${attachment.name})` : '',
            finalText,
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
      const result = await sendWhatsAppTemplate({
        to: recipientTo,
        templateName: cleanTemplate,
        languageCode: String(languageCode || 'en_US').trim(),
        bodyParams,
      });
      wamid = result.wamid;
      deliveredViaMeta = true;
      const paramList = Array.isArray(bodyParams)
        ? bodyParams.map((v) => String(v || '').trim()).filter(Boolean)
        : [];
      messagePreview =
        paramList.length > 0
          ? `[Template: ${cleanTemplate}] ${paramList.join(' • ')}`
          : `[Template: ${cleanTemplate}]`;

      await leadRef.collection('messages').doc(wamid).set({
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
      await leadRef.update({
        lastMessagePreview: messagePreview.slice(0, 120),
        lastActivityAt: FieldValue.serverTimestamp(),
        unreadCount: 0,
      });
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

      await leadRef.collection('messages').doc(wamid).set({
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
      await leadRef.update({
        lastMessagePreview: cleanText.slice(0, 120),
        lastActivityAt: FieldValue.serverTimestamp(),
        unreadCount: 0,
      });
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
