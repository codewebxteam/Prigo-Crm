import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getDatabase, type Database } from 'firebase/database';
import {
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
} from 'firebase/firestore';

export const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || 'AIzaSyDdieQjVfE0JL4xHNOequi4_9DrNgVPKPo',
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || 'prigo-crm-42072.firebaseapp.com',
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || 'prigo-crm-42072',
  storageBucket:
    import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || 'prigo-crm-42072.firebasestorage.app',
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || '240344753702',
  appId: import.meta.env.VITE_FIREBASE_APP_ID || '1:240344753702:web:780cbf4d2f6cc0a6d968e7',
  measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID || 'G-ECMP2PSHQJ',
  databaseURL:
    import.meta.env.VITE_FIREBASE_DATABASE_URL ||
    'https://prigo-crm-42072-default-rtdb.asia-southeast1.firebasedatabase.app',
};

export const firebaseApp = initializeApp(firebaseConfig);
export const auth = getAuth(firebaseApp);

// Cloud Firestore with IndexedDB persistent offline cache (leads, chats, timeline, users, reports)
export const db = initializeFirestore(firebaseApp, {
  localCache: persistentLocalCache({
    tabManager: persistentMultipleTabManager(),
  }),
});

// Realtime Database (instant online/offline presence & typing indicators)
function createRtdb(): Database | null {
  try {
    return getDatabase(firebaseApp, firebaseConfig.databaseURL);
  } catch {
    return null;
  }
}
export const rtdb = createRtdb();
