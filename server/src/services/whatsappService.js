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
