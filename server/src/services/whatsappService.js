import { config, isWhatsAppConfigured } from '../config.js';

export function normalizeIndianPhone(raw) {
  const digits = String(raw || '').replace(/\D/g, '');
  if (!digits) return '';
  return digits.length > 10 ? digits.slice(-10) : digits;
}

export function toWhatsAppNumber(raw) {
  const digits = String(raw || '').replace(/\D/g, '');
  if (digits.length === 10) return `91${digits}`;
  return digits;
}

export function formatDisplayPhone(raw) {
  const ten = normalizeIndianPhone(raw);
  if (ten.length === 10) {
    return `+91 ${ten.slice(0, 5)} ${ten.slice(5)}`;
  }
  const digits = String(raw || '').replace(/\D/g, '');
  return digits ? `+${digits}` : '';
}

export function formatFileSize(bytes) {
  if (!bytes || bytes <= 0) return '0 KB';
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function getMessagesEndpoint() {
  return `https://graph.facebook.com/${config.whatsapp.apiVersion}/${config.whatsapp.phoneNumberId}/messages`;
}

export async function sendWhatsAppText({ to, text }) {
  if (!isWhatsAppConfigured()) {
    throw new Error('WhatsApp Cloud API token is not configured in .env');
  }

  const res = await fetch(getMessagesEndpoint(), {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${config.whatsapp.accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      messaging_product: 'whatsapp',
      recipient_type: 'individual',
      to: toWhatsAppNumber(to),
      type: 'text',
      text: {
        preview_url: true,
        body: text,
      },
    }),
  });

  const data = await res.json();
  if (!res.ok) {
    throw new Error(data?.error?.message || `Meta API error (${res.status})`);
  }
  return {
    wamid: data?.messages?.[0]?.id || `out-${Date.now()}`,
    raw: data,
  };
}

export async function sendWhatsAppMedia({ to, type, link, caption, filename }) {
  if (!isWhatsAppConfigured()) {
    throw new Error('WhatsApp Cloud API token is not configured in .env');
  }

  const waType = type === 'pdf' ? 'document' : type;
  const mediaPayload = { link };
  if (caption) mediaPayload.caption = caption;
  if (waType === 'document' && filename) mediaPayload.filename = filename;

  const res = await fetch(getMessagesEndpoint(), {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${config.whatsapp.accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      messaging_product: 'whatsapp',
      recipient_type: 'individual',
      to: toWhatsAppNumber(to),
      type: waType,
      [waType]: mediaPayload,
    }),
  });

  const data = await res.json();
  if (!res.ok) {
    throw new Error(data?.error?.message || `Meta media API error (${res.status})`);
  }
  return {
    wamid: data?.messages?.[0]?.id || `out-${Date.now()}`,
    raw: data,
  };
}

export async function sendWhatsAppTemplate({
  to,
  templateName,
  languageCode = 'en_US',
  bodyParams = [],
}) {
  if (!isWhatsAppConfigured()) {
    throw new Error('WhatsApp Cloud API token is not configured in .env');
  }

  const template = {
    name: String(templateName).trim(),
    language: { code: String(languageCode).trim() || 'en_US' },
  };

  const cleanParams = Array.isArray(bodyParams)
    ? bodyParams.map((v) => String(v ?? '').trim()).filter(Boolean)
    : [];

  if (cleanParams.length > 0) {
    template.components = [
      {
        type: 'body',
        parameters: cleanParams.map((text) => ({ type: 'text', text })),
      },
    ];
  }

  const res = await fetch(getMessagesEndpoint(), {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${config.whatsapp.accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      messaging_product: 'whatsapp',
      to: toWhatsAppNumber(to),
      type: 'template',
      template,
    }),
  });

  const data = await res.json();
  if (!res.ok) {
    throw new Error(data?.error?.message || `Meta template API error (${res.status})`);
  }
  return {
    wamid: data?.messages?.[0]?.id || `out-${Date.now()}`,
    raw: data,
  };
}

export async function downloadIncomingWhatsAppMedia(mediaId) {
  if (!isWhatsAppConfigured()) {
    throw new Error('WhatsApp Cloud API token is not configured');
  }

  const metaRes = await fetch(
    `https://graph.facebook.com/${config.whatsapp.apiVersion}/${mediaId}`,
    {
      headers: {
        Authorization: `Bearer ${config.whatsapp.accessToken}`,
      },
    }
  );
  const metaData = await metaRes.json();
  if (!metaRes.ok || !metaData?.url) {
    throw new Error(metaData?.error?.message || 'Failed to resolve Meta media URL');
  }

  const fileRes = await fetch(metaData.url, {
    headers: {
      Authorization: `Bearer ${config.whatsapp.accessToken}`,
    },
  });
  if (!fileRes.ok) {
    throw new Error(`Failed to download Meta media (${fileRes.status})`);
  }

  const arrayBuffer = await fileRes.arrayBuffer();
  return {
    buffer: Buffer.from(arrayBuffer),
    mimeType: metaData.mime_type || fileRes.headers.get('content-type') || 'application/octet-stream',
    fileSize: metaData.file_size || arrayBuffer.byteLength,
  };
}

function assertWabaConfigured() {
  if (!isWhatsAppConfigured() || !config.whatsapp.wabaId.trim()) {
    throw new Error('WHATSAPP_ACCESS_TOKEN and WHATSAPP_WABA_ID must be configured in environment');
  }
}

function formatMetaError(data, fallbackStatus) {
  return (
    data?.error?.error_user_msg ||
    data?.error?.error_user_title ||
    data?.error?.message ||
    `Meta API error (${fallbackStatus})`
  );
}

export function normalizeTemplateName(raw) {
  return String(raw || '')
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, '_')
    .replace(/[^a-z0-9_]/g, '')
    .replace(/_+/g, '_')
    .replace(/^_+|_+$/g, '');
}

export async function listMetaTemplates({ status } = {}) {
  assertWabaConfigured();
  const params = new URLSearchParams({
    fields: 'id,name,language,status,category,components,rejected_reason',
    limit: '100',
  });
  const res = await fetch(
    `https://graph.facebook.com/${config.whatsapp.apiVersion}/${config.whatsapp.wabaId}/message_templates?${params.toString()}`,
    {
      headers: { Authorization: `Bearer ${config.whatsapp.accessToken}` },
    }
  );
  const data = await res.json();
  if (!res.ok) {
    throw new Error(formatMetaError(data, res.status));
  }
  const items = Array.isArray(data?.data) ? data.data : [];
  const mapped = items.map((t) => {
    const comps = Array.isArray(t.components) ? t.components : [];
    const header = comps.find((c) => c.type === 'HEADER' && c.format === 'TEXT');
    const body = comps.find((c) => c.type === 'BODY');
    const footer = comps.find((c) => c.type === 'FOOTER');
    const bodyText = body?.text || '';
    const vars = Array.from(
      new Set((bodyText.match(/\{\{\d+\}\}/g) || []).map((v) => Number(v.replace(/\D/g, ''))))
    ).sort((a, b) => a - b);
    return {
      id: t.id,
      name: t.name,
      language: t.language,
      status: t.status,
      category: t.category,
      headerText: header?.text || '',
      bodyText,
      footerText: footer?.text || '',
      variableCount: vars.length,
      rejectedReason: t.rejected_reason && t.rejected_reason !== 'NONE' ? t.rejected_reason : null,
    };
  });
  if (status) {
    const want = String(status).toUpperCase();
    return mapped.filter((t) => String(t.status || '').toUpperCase() === want);
  }
  return mapped;
}

export async function createMetaTemplate({
  name,
  category = 'MARKETING',
  language = 'en_US',
  headerText = '',
  bodyText = '',
  footerText = '',
  sampleValues = [],
}) {
  assertWabaConfigured();

  const cleanName = normalizeTemplateName(name);
  if (!cleanName || cleanName.length < 3) {
    throw new Error('Template name must be at least 3 characters (lowercase letters, numbers, underscores)');
  }
  const cleanCategory = ['MARKETING', 'UTILITY', 'AUTHENTICATION'].includes(
    String(category).toUpperCase()
  )
    ? String(category).toUpperCase()
    : 'MARKETING';
  const cleanLanguage = String(language || 'en_US').trim() || 'en_US';
  const cleanBody = String(bodyText || '').trim();
  if (!cleanBody) {
    throw new Error('Template body message is required');
  }

  const components = [];
  const cleanHeader = String(headerText || '').trim();
  if (cleanHeader) {
    components.push({ type: 'HEADER', format: 'TEXT', text: cleanHeader });
  }

  const bodyComp = { type: 'BODY', text: cleanBody };
  const matches = Array.from(
    new Set((cleanBody.match(/\{\{\d+\}\}/g) || []).map((v) => Number(v.replace(/\D/g, ''))))
  ).sort((a, b) => a - b);

  if (matches.length > 0) {
    const examples = matches.map((num, idx) => {
      const provided = String(sampleValues?.[idx] ?? sampleValues?.[num - 1] ?? '').trim();
      return provided || `Sample${num}`;
    });
    bodyComp.example = { body_text: [examples] };
  }
  components.push(bodyComp);

  const cleanFooter = String(footerText || '').trim();
  if (cleanFooter) {
    components.push({ type: 'FOOTER', text: cleanFooter });
  }

  const res = await fetch(
    `https://graph.facebook.com/${config.whatsapp.apiVersion}/${config.whatsapp.wabaId}/message_templates`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${config.whatsapp.accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        name: cleanName,
        category: cleanCategory,
        language: cleanLanguage,
        components,
      }),
    }
  );

  const data = await res.json();
  if (!res.ok) {
    throw new Error(formatMetaError(data, res.status));
  }
  return {
    id: data?.id || null,
    name: cleanName,
    category: data?.category || cleanCategory,
    language: cleanLanguage,
    status: data?.status || 'PENDING',
  };
}

export async function deleteMetaTemplate({ name, hsmId } = {}) {
  assertWabaConfigured();
  const cleanName = normalizeTemplateName(name);
  if (!cleanName) {
    throw new Error('Template name is required');
  }
  const params = new URLSearchParams({ name: cleanName });
  if (hsmId) params.set('hsm_id', String(hsmId));

  const res = await fetch(
    `https://graph.facebook.com/${config.whatsapp.apiVersion}/${config.whatsapp.wabaId}/message_templates?${params.toString()}`,
    {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${config.whatsapp.accessToken}` },
    }
  );
  const data = await res.json();
  if (!res.ok) {
    throw new Error(formatMetaError(data, res.status));
  }
  return { ok: true, name: cleanName };
}

export async function getMetaBillingAnalytics({ startUnix, endUnix } = {}) {
  assertWabaConfigured();
  const now = Math.floor(Date.now() / 1000);
  const safeEnd = Number.isFinite(endUnix) ? Math.min(now, Math.floor(endUnix)) : now;
  const safeStart = Number.isFinite(startUnix)
    ? Math.max(safeEnd - 365 * 86400, Math.floor(startUnix))
    : safeEnd - 30 * 86400;

  const fields = [
    'id',
    'name',
    'currency',
    `analytics.start(${safeStart}).end(${safeEnd}).granularity(DAY)`,
    `pricing_analytics.start(${safeStart}).end(${safeEnd}).granularity(DAILY).dimensions(PRICING_CATEGORY,PRICING_TYPE)`,
  ].join(',');

  const res = await fetch(
    `https://graph.facebook.com/${config.whatsapp.apiVersion}/${config.whatsapp.wabaId}?fields=${encodeURIComponent(fields)}`,
    {
      headers: { Authorization: `Bearer ${config.whatsapp.accessToken}` },
    }
  );
  const data = await res.json();
  if (!res.ok) {
    throw new Error(formatMetaError(data, res.status));
  }

  const msgPoints = Array.isArray(data?.analytics?.data_points)
    ? data.analytics.data_points
    : [];
  let totalSent = 0;
  let totalDelivered = 0;
  for (const pt of msgPoints) {
    totalSent += Number(pt.sent || 0);
    totalDelivered += Number(pt.delivered || 0);
  }

  const pricingGroups = Array.isArray(data?.pricing_analytics?.data)
    ? data.pricing_analytics.data
    : [];
  let totalVolume = 0;
  let freeVolume = 0;
  let paidVolume = 0;
  let totalCost = 0;
  const byCategory = {
    SERVICE: { volume: 0, cost: 0 },
    UTILITY: { volume: 0, cost: 0 },
    MARKETING: { volume: 0, cost: 0 },
    AUTHENTICATION: { volume: 0, cost: 0 },
  };

  for (const group of pricingGroups) {
    const pts = Array.isArray(group?.data_points) ? group.data_points : [];
    for (const pt of pts) {
      const vol = Number(pt.volume || 0);
      const cost = Number(pt.cost || 0);
      const cat = String(pt.pricing_category || 'SERVICE').toUpperCase();
      const type = String(pt.pricing_type || '').toUpperCase();
      totalVolume += vol;
      totalCost += cost;
      if (cost === 0 || type.startsWith('FREE_')) freeVolume += vol;
      else paidVolume += vol;
      if (!byCategory[cat]) byCategory[cat] = { volume: 0, cost: 0 };
      byCategory[cat].volume += vol;
      byCategory[cat].cost = Math.round((byCategory[cat].cost + cost) * 100) / 100;
    }
  }

  return {
    wabaId: data?.id || config.whatsapp.wabaId,
    wabaName: data?.name || 'Prigo Energy',
    currency: data?.currency || 'INR',
    periodStart: new Date(safeStart * 1000).toISOString(),
    periodEnd: new Date(safeEnd * 1000).toISOString(),
    totalSent,
    totalDelivered,
    totalVolume,
    freeVolume,
    paidVolume,
    totalCost: Math.round(totalCost * 100) / 100,
    byCategory,
  };
}
