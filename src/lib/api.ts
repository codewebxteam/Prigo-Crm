import { auth } from './firebase';

const API_BASE = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '');

export async function apiRequest<T>(
  path: string,
  options: RequestInit & { requireAuth?: boolean } = {}
): Promise<T> {
  const { requireAuth = true, headers, ...rest } = options;
  const finalHeaders = new Headers(headers);

  if (!finalHeaders.has('Content-Type') && rest.body && !(rest.body instanceof FormData)) {
    finalHeaders.set('Content-Type', 'application/json');
  }

  if (requireAuth) {
    const user = auth.currentUser;
    if (!user) {
      throw new Error('Please sign in first.');
    }
    const token = await user.getIdToken();
    finalHeaders.set('Authorization', `Bearer ${token}`);
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...rest,
    headers: finalHeaders,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data?.error || `Request failed (${res.status})`);
  }
  return data as T;
}

export interface ServerHealth {
  ok: boolean;
  service: string;
  firebaseProjectId: string;
  firebaseAdminReady: boolean;
  firebaseAdminError: string | null;
  whatsappApiConfigured: boolean;
  imagekitConfigured: boolean;
}

export async function fetchServerHealth(): Promise<ServerHealth | null> {
  try {
    return await apiRequest<ServerHealth>('/api/health', { requireAuth: false });
  } catch {
    return null;
  }
}
