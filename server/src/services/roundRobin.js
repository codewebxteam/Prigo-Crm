import { adminDb, FieldValue } from '../firebaseAdmin.js';

export function normalizeDepartment(raw) {
  const clean = String(raw || '').trim().toLowerCase();
  if (!clean) return null;
  if (clean === 'solar' || clean.includes('solar')) return 'Solar';
  if (clean === 'ro' || /\bro\b/.test(clean) || clean.includes('purifier')) return 'RO';
  return null;
}

export async function getUserEffectiveDepartment(uid) {
  if (!uid || uid === 'unassigned') return null;
  const snap = await adminDb.collection('users').doc(uid).get();
  if (!snap.exists) return null;
  const data = snap.data();
  const direct = normalizeDepartment(data?.department);
  if (direct) return direct;
  if (data?.managerId) {
    const mgSnap = await adminDb.collection('users').doc(data.managerId).get();
    if (mgSnap.exists) {
      return normalizeDepartment(mgSnap.data()?.department);
    }
  }
  return null;
}

async function pickLeastRecentlyAssigned(candidates) {
  if (candidates.length === 0) return null;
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
    name: chosen.name || (chosen.role === 'manager' ? 'Manager' : chosen.role === 'admin' ? 'Admin' : 'Telecaller'),
    managerId:
      chosen.role === 'manager'
        ? chosen.uid
        : chosen.role === 'telecaller'
          ? chosen.managerId || null
          : null,
    department: chosen.effectiveDept || null,
  };
}

/**
 * Picks the next eligible telecaller using fair department-scoped Round-Robin.
 * - Solar lead -> ONLY active Solar telecallers (fallback: Solar manager -> Admin)
 * - RO lead -> ONLY active RO telecallers (fallback: RO manager -> Admin)
 * - Unclassified lead -> all active assigned telecallers (fallback: Manager -> Admin)
 *
 * Assignment timestamps live in backend-only `rr_state/{uid}` so client-facing
 * `users/{uid}` documents stay strictly aligned with Firestore Security Rules.
 */
export async function pickRoundRobinTelecaller(category = null) {
  const settingsSnap = await adminDb.collection('settings').doc('global').get();
  const roundRobinActiveOnly = settingsSnap.exists
    ? settingsSnap.data()?.roundRobinActiveOnly !== false
    : true;

  const targetDept = normalizeDepartment(category);

  const snap = await adminDb
    .collection('users')
    .where('isBlocked', '==', false)
    .get();

  const users = snap.docs.map((doc) => ({ uid: doc.id, ...doc.data() }));
  const managerMap = new Map(
    users.filter((u) => u.role === 'manager').map((u) => [u.uid, u])
  );

  const withDept = users.map((u) => {
    const directDept = normalizeDepartment(u.department);
    const managerDept =
      u.role === 'telecaller' && u.managerId
        ? normalizeDepartment(managerMap.get(u.managerId)?.department)
        : null;
    return {
      ...u,
      effectiveDept: directDept || managerDept || null,
    };
  });

  const eligibleTelecallers = withDept
    .filter((u) => u.role === 'telecaller')
    .filter((u) => Boolean(u.managerId))
    .filter((u) => (roundRobinActiveOnly ? Boolean(u.isActive) : true));

  const eligibleManagers = withDept
    .filter((u) => u.role === 'manager')
    .filter((u) => (roundRobinActiveOnly ? Boolean(u.isActive) : true));

  const admins = withDept.filter((u) => u.role === 'admin');

  if (targetDept) {
    // 1. Strictly rotate among active telecallers in the matching department
    const deptTelecallers = eligibleTelecallers.filter(
      (u) => u.effectiveDept === targetDept
    );
    if (deptTelecallers.length > 0) {
      return pickLeastRecentlyAssigned(deptTelecallers);
    }

    // 2. Fallback to that department's manager (keeps Solar/RO teams isolated)
    const deptManagers = eligibleManagers.filter(
      (u) => u.effectiveDept === targetDept
    );
    if (deptManagers.length > 0) {
      return pickLeastRecentlyAssigned(deptManagers);
    }

    // 3. Fallback to any manager in that department even if paused
    const anyDeptManagers = withDept.filter(
      (u) => u.role === 'manager' && u.effectiveDept === targetDept
    );
    if (anyDeptManagers.length > 0) {
      return pickLeastRecentlyAssigned(anyDeptManagers);
    }

    // 4. Fallback to Admin so a Solar lead never leaks to RO team (or vice versa)
    if (admins.length > 0) {
      return pickLeastRecentlyAssigned(admins);
    }
  } else {
    // Unclassified message: rotate across all eligible assigned telecallers
    if (eligibleTelecallers.length > 0) {
      return pickLeastRecentlyAssigned(eligibleTelecallers);
    }
    if (eligibleManagers.length > 0) {
      return pickLeastRecentlyAssigned(eligibleManagers);
    }
    if (admins.length > 0) {
      return pickLeastRecentlyAssigned(admins);
    }
  }

  return {
    uid: 'unassigned',
    name: 'Unassigned',
    managerId: null,
    department: targetDept,
  };
}
