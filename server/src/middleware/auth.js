import { adminAuth, adminDb, isAdminInitialized } from '../firebaseAdmin.js';

export function ensureFirebaseReady(_req, res, next) {
  if (!isAdminInitialized() || !adminAuth || !adminDb) {
    return res.status(503).json({
      error:
        'Firebase Admin SDK not initialized. Place serviceAccountKey.json in project root (or set FIREBASE_SERVICE_ACCOUNT_PATH).',
    });
  }
  return next();
}

export async function requireAuth(req, res, next) {
  if (!isAdminInitialized() || !adminAuth || !adminDb) {
    return res.status(503).json({
      error: 'Firebase Admin SDK not initialized.',
    });
  }

  const authHeader = req.headers.authorization || '';
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  if (!match) {
    return res.status(401).json({ error: 'Missing Authorization Bearer token' });
  }

  try {
    const decoded = await adminAuth.verifyIdToken(match[1], true);
    const userSnap = await adminDb.collection('users').doc(decoded.uid).get();
    if (!userSnap.exists) {
      return res.status(403).json({ error: 'CRM user profile not found' });
    }
    const profile = { uid: decoded.uid, ...userSnap.data() };
    if (profile.isBlocked) {
      return res.status(403).json({ error: 'Access Denied: account is blocked' });
    }
    req.crmUser = profile;
    return next();
  } catch (err) {
    return res.status(401).json({
      error: 'Invalid or expired authentication token',
      details: err instanceof Error ? err.message : undefined,
    });
  }
}

export function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.crmUser || !roles.includes(req.crmUser.role)) {
      return res.status(403).json({ error: 'Insufficient role permissions' });
    }
    return next();
  };
}

export function canAccessLead(crmUser, lead) {
  if (!crmUser || !lead) return false;
  if (crmUser.role === 'admin') return true;
  if (crmUser.role === 'manager') return lead.managerId === crmUser.uid;
  return lead.assignedToId === crmUser.uid;
}
