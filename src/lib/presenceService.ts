import {
  onDisconnect,
  onValue,
  ref,
  serverTimestamp,
  set,
  type Unsubscribe,
} from 'firebase/database';
import { rtdb } from './firebase';

export interface PresenceRecord {
  online: boolean;
  lastSeen: number;
}

/**
 * Tracks a signed-in user's instant online/offline dot via Realtime Database.
 * Automatically flips to offline when tab closes or network drops.
 */
export function startUserPresence(uid: string): () => void {
  if (!rtdb || !uid) return () => {};
  const database = rtdb;

  try {
    const connectedRef = ref(database, '.info/connected');
    const userPresenceRef = ref(database, `presence/${uid}`);

    const unsubscribe = onValue(connectedRef, (snap) => {
      if (snap.val() !== true) return;
      onDisconnect(userPresenceRef)
        .set({ online: false, lastSeen: serverTimestamp() })
        .then(() => {
          set(userPresenceRef, { online: true, lastSeen: serverTimestamp() }).catch(
            () => {}
          );
        })
        .catch(() => {});
    });

    return () => {
      unsubscribe();
      set(userPresenceRef, { online: false, lastSeen: serverTimestamp() }).catch(
        () => {}
      );
    };
  } catch {
    return () => {};
  }
}

export function subscribeAllPresence(
  onChange: (map: Record<string, PresenceRecord>) => void
): Unsubscribe {
  if (!rtdb) return () => {};
  return onValue(ref(rtdb, 'presence'), (snap) => {
    const val = snap.val();
    onChange(val && typeof val === 'object' ? (val as Record<string, PresenceRecord>) : {});
  });
}

export function setTypingStatus(leadId: string, uid: string, isTyping: boolean): void {
  if (!rtdb || !leadId || !uid) return;
  set(ref(rtdb, `typing/${leadId}/${uid}`), isTyping).catch(() => {});
}

export function subscribeLeadTyping(
  leadId: string,
  onChange: (typingUserIds: string[]) => void
): Unsubscribe {
  if (!rtdb || !leadId) return () => {};
  return onValue(ref(rtdb, `typing/${leadId}`), (snap) => {
    const val = snap.val();
    if (!val || typeof val !== 'object') {
      onChange([]);
      return;
    }
    const active = Object.entries(val as Record<string, boolean>)
      .filter(([, flag]) => flag === true)
      .map(([uid]) => uid);
    onChange(active);
  });
}
