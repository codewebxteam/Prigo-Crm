import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import admin from 'firebase-admin';
import { config } from './config.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '../..');

let initialized = false;
let initError = null;

function resolveCredential() {
  if (config.firebaseServiceAccountJson.trim()) {
    const raw = config.firebaseServiceAccountJson.trim();
    const parsed = JSON.parse(
      raw.startsWith('{') ? raw : Buffer.from(raw, 'base64').toString('utf8')
    );
    return admin.credential.cert(parsed);
  }

  const candidatePaths = [
    config.firebaseServiceAccountPath,
    path.join(rootDir, 'serviceAccountKey.json'),
    path.join(rootDir, 'server/serviceAccountKey.json'),
  ].filter(Boolean);

  for (const candidate of candidatePaths) {
    const resolved = path.isAbsolute(candidate)
      ? candidate
      : path.resolve(rootDir, candidate);
    if (fs.existsSync(resolved)) {
      const parsed = JSON.parse(fs.readFileSync(resolved, 'utf8'));
      return admin.credential.cert(parsed);
    }
  }

  return admin.credential.applicationDefault();
}

try {
  if (!admin.apps.length) {
    admin.initializeApp({
      credential: resolveCredential(),
      projectId: config.firebaseProjectId,
    });
  }
  initialized = true;
} catch (err) {
  initError = err instanceof Error ? err.message : String(err);
  console.warn(
    '[Firebase Admin] Not initialized yet. Add serviceAccountKey.json or FIREBASE_SERVICE_ACCOUNT_PATH. Details:',
    initError
  );
}

export const adminAuth = initialized ? admin.auth() : null;
export const adminDb = initialized ? admin.firestore() : null;
export const FieldValue = admin.firestore.FieldValue;
export const Timestamp = admin.firestore.Timestamp;

export function isAdminInitialized() {
  return initialized;
}

export function getAdminInitError() {
  return initError;
}
