import { adminDb, FieldValue } from '../firebaseAdmin.js';

/**
 * Picks the next eligible telecaller using fair Round-Robin ordering.
 * Assignment timestamps live in backend-only `rr_state/{uid}` so client-facing
 * `users/{uid}` documents stay strictly aligned with Firestore Security Rules.
 */
export async function pickRoundRobinTelecaller() {
  const settingsSnap = await adminDb.collection('settings').doc('global').get();
  const roundRobinActiveOnly = settingsSnap.exists
    ? settingsSnap.data()?.roundRobinActiveOnly !== false
    : true;

  const snap = await adminDb
    .collection('users')
    .where('role', '==', 'telecaller')
    .where('isBlocked', '==', false)
    .get();

  const candidates = snap.docs
    .map((doc) => ({ uid: doc.id, ...doc.data() }))
    .filter((u) => Boolean(u.managerId))
    .filter((u) => (roundRobinActiveOnly ? Boolean(u.isActive) : true));

  if (candidates.length === 0) {
    const fallbackSnap = await adminDb
      .collection('users')
      .where('role', 'in', ['manager', 'admin'])
      .where('isBlocked', '==', false)
      .limit(1)
      .get();

    if (fallbackSnap.empty) {
      return {
        uid: 'unassigned',
        name: 'Unassigned',
        managerId: null,
      };
    }
    const f = fallbackSnap.docs[0];
    return {
      uid: f.id,
      name: f.data().name || 'Manager',
      managerId: f.data().role === 'manager' ? f.id : null,
    };
  }

  const rrSnaps = await Promise.all(
    candidates.map((u) => adminDb.collection('rr_state').doc(u.uid).get())
  );

  const enriched = candidates.map((u, idx) => ({
    ...u,
    lastAssignedMs: rrSnaps[idx].exists
      ? rrSnaps[idx].data()?.lastAssignedAt?.toMillis?.() ?? 0
      : 0,
  }));

  enriched.sort((a, b) => a.lastAssignedMs - b.lastAssignedMs);

  const chosen = enriched[0];
  await adminDb.collection('rr_state').doc(chosen.uid).set(
    { lastAssignedAt: FieldValue.serverTimestamp() },
    { merge: true }
  );

  return {
    uid: chosen.uid,
    name: chosen.name || 'Telecaller',
    managerId: chosen.managerId || null,
  };
}
