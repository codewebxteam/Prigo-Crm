import crypto from 'node:crypto';
import { config, isImageKitConfigured } from '../config.js';

export function getImageKitAuthParams() {
  if (!isImageKitConfigured()) {
    throw new Error('ImageKit is not configured. Add IMAGEKIT_* keys in .env');
  }
  const token = crypto.randomUUID();
  const expire = Math.floor(Date.now() / 1000) + 60 * 10; // 10 minutes
  const signature = crypto
    .createHmac('sha1', config.imagekit.privateKey)
    .update(token + expire)
    .digest('hex');

  return {
    token,
    expire,
    signature,
    publicKey: config.imagekit.publicKey,
    urlEndpoint: config.imagekit.urlEndpoint,
  };
}

export async function uploadBufferToImageKit({
  buffer,
  fileName,
  folder = '/prigo-crm/incoming',
  mimeType = 'application/octet-stream',
}) {
  if (!isImageKitConfigured()) {
    return null;
  }

  const form = new FormData();
  const blob = new Blob([buffer], { type: mimeType });
  form.append('file', blob, fileName);
  form.append('fileName', fileName);
  form.append('folder', folder);
  form.append('useUniqueFileName', 'true');

  const authHeader = Buffer.from(`${config.imagekit.privateKey}:`).toString('base64');
  const res = await fetch('https://upload.imagekit.io/api/v1/files/upload', {
    method: 'POST',
    headers: {
      Authorization: `Basic ${authHeader}`,
    },
    body: form,
  });

  const data = await res.json();
  if (!res.ok) {
    throw new Error(data?.message || `ImageKit upload failed (${res.status})`);
  }

  return {
    url: data.url,
    fileId: data.fileId,
    name: data.name || fileName,
    size: data.size || buffer.length,
    mimeType,
  };
}
