import { formatFileSize } from '../lib/crmUtils';
import type { MediaAttachment, MediaType } from '../types/crm';
import { apiRequest } from './api';

interface ImageKitAuthResponse {
  token: string;
  expire: number;
  signature: string;
  publicKey: string;
  urlEndpoint: string;
}

/**
 * Uploads an image, PDF, or video directly from the browser to ImageKit
 * using short-lived signed parameters from the Express server.
 */
export async function uploadMediaToImageKit(
  file: File,
  type: MediaType,
  folder = '/prigo-crm/outgoing'
): Promise<MediaAttachment> {
  const authParams = await apiRequest<ImageKitAuthResponse>('/api/imagekit/auth');

  const form = new FormData();
  form.append('file', file);
  form.append('fileName', file.name);
  form.append('folder', folder);
  form.append('useUniqueFileName', 'true');
  form.append('publicKey', authParams.publicKey);
  form.append('token', authParams.token);
  form.append('expire', String(authParams.expire));
  form.append('signature', authParams.signature);

  const res = await fetch('https://upload.imagekit.io/api/v1/files/upload', {
    method: 'POST',
    body: form,
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data?.message || `ImageKit upload failed (${res.status})`);
  }

  return {
    id: data.fileId || `ik-${Date.now()}`,
    type,
    name: data.name || file.name,
    size: formatFileSize(data.size || file.size),
    url: data.url,
    mimeType: file.type || (type === 'pdf' ? 'application/pdf' : 'application/octet-stream'),
  };
}
