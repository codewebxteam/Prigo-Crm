import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '../..');

// Load root .env first (local dev), then optional server/.env; Railway injects process.env directly
dotenv.config({ path: path.join(rootDir, '.env') });
dotenv.config({ path: path.join(rootDir, 'server/.env'), override: true });

export const config = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: Number(process.env.PORT || 4000),
  corsOrigin:
    process.env.CORS_ORIGIN ||
    'http://localhost:5173,https://prigo-crm.vercel.app,https://crm.prigoenergy.com,https://prigo-crm-42072.web.app,https://prigo-crm-42072.firebaseapp.com',
  publicBaseUrl: (process.env.PUBLIC_BASE_URL || '').replace(/\/$/, ''),
  firebaseProjectId: process.env.FIREBASE_PROJECT_ID || 'prigo-crm-42072',
  firebaseServiceAccountPath:
    process.env.FIREBASE_SERVICE_ACCOUNT_PATH ||
    process.env.GOOGLE_APPLICATION_CREDENTIALS ||
    '',
  firebaseServiceAccountJson: process.env.FIREBASE_SERVICE_ACCOUNT_JSON || '',
  whatsapp: {
    accessToken: process.env.WHATSAPP_ACCESS_TOKEN || '',
    phoneNumberId: process.env.WHATSAPP_PHONE_NUMBER_ID || '',
    wabaId: process.env.WHATSAPP_WABA_ID || '',
    verifyToken: process.env.WHATSAPP_WEBHOOK_VERIFY_TOKEN || 'prigo_wa_verify_2026',
    apiVersion: process.env.WHATSAPP_API_VERSION || 'v25.0',
    appSecret: process.env.WHATSAPP_APP_SECRET || '',
  },
  imagekit: {
    publicKey: process.env.IMAGEKIT_PUBLIC_KEY || '',
    privateKey: process.env.IMAGEKIT_PRIVATE_KEY || '',
    urlEndpoint: process.env.IMAGEKIT_URL_ENDPOINT || '',
  },
  geminiApiKey: process.env.GEMINI_API_KEY || '',
};

export function isWhatsAppConfigured() {
  const token = config.whatsapp.accessToken.trim();
  return Boolean(
    token &&
      !token.includes('apna_token') &&
      !token.includes('your_') &&
      config.whatsapp.phoneNumberId.trim()
  );
}

export function isImageKitConfigured() {
  const pub = config.imagekit.publicKey.trim();
  const priv = config.imagekit.privateKey.trim();
  const end = config.imagekit.urlEndpoint.trim();
  return Boolean(
    pub &&
      priv &&
      end &&
      !pub.includes('your_') &&
      !priv.includes('your_') &&
      !end.includes('your_')
  );
}
