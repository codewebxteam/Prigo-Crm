import express from 'express';
import { adminAuth, adminDb, FieldValue } from '../firebaseAdmin.js';
import { ensureFirebaseReady, requireAuth, requireRole } from '../middleware/auth.js';
import { getImageKitAuthParams } from '../services/imagekitService.js';
import { normalizeDepartment } from '../services/roundRobin.js';
import { normalizeIndianPhone } from '../services/whatsappService.js';

export const usersRouter = express.Router();

// Public Login ID -> Email resolver so users can log in with `rahul.tc101` OR email
usersRouter.post('/auth/resolve-login', ensureFirebaseReady, async (req, res) => {
  try {
    const raw = String(req.body?.identifier || '').trim().toLowerCase();
    if (!raw) {
      return res.status(400).json({ error: 'Login ID or email is required' });
    }
    if (raw.includes('@')) {
      return res.json({ email: raw });
    }

    const snap = await adminDb
      .collection('users')
      .where('loginId', '==', raw)
      .limit(1)
      .get();

    if (snap.empty) {
      return res.status(404).json({ error: 'Account not found for this Login ID' });
    }
    return res.json({ email: snap.docs[0].data().email });
  } catch (err) {
    console.error('[ResolveLogin] Error:', err);
    return res.status(500).json({ error: 'Unable to resolve login ID' });
  }
});

// Signed upload auth parameters for direct browser -> ImageKit uploads
usersRouter.get('/imagekit/auth', requireAuth, (_req, res) => {
  try {
    const authParams = getImageKitAuthParams();
    return res.json(authParams);
  } catch (err) {
    return res.status(503).json({
      error: err instanceof Error ? err.message : 'ImageKit not configured',
    });
  }
});

// Create Manager (Admin only) or Telecaller (Admin / Manager) with unique phone enforcement
usersRouter.post('/users', requireAuth, requireRole('admin', 'manager'), async (req, res) => {
  try {
    const {
      role = 'telecaller',
      name,
      email,
      phone,
      employeeCode,
      loginId,
      password,
      managerId,
      experience = 'Fresher',
      department = 'Inside Sales',
      city = '',
      whatsappNumber = '',
      shift = '9:30 AM – 6:30 PM',
      bio = '',
      targetMonthly = 10,
      permissions = null,
      initialMemberIds = [],
    } = req.body || {};

    if (!name?.trim() || !phone?.trim() || !loginId?.trim() || !password) {
      return res
        .status(400)
        .json({ error: 'Name, phone, login ID, and password are required' });
    }
    if (String(password).length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters' });
    }

    const targetRole = role === 'manager' ? 'manager' : 'telecaller';
    if (req.crmUser.role === 'manager' && targetRole !== 'telecaller') {
      return res.status(403).json({ error: 'Managers can only onboard Telecallers' });
    }

    const phoneNormalized = normalizeIndianPhone(phone);
    if (phoneNormalized.length !== 10) {
      return res.status(400).json({ error: 'Enter a valid 10-digit Indian phone number' });
    }

    // Strict global unique phone check across all users
    const phoneCheck = await adminDb
      .collection('users')
      .where('phoneNormalized', '==', phoneNormalized)
      .limit(1)
      .get();
    if (!phoneCheck.empty) {
      return res.status(409).json({
        error: `A profile already exists for this phone number (${phoneCheck.docs[0].data().name}).`,
      });
    }

    const cleanLoginId = String(loginId).trim().toLowerCase();
    const loginCheck = await adminDb
      .collection('users')
      .where('loginId', '==', cleanLoginId)
      .limit(1)
      .get();
    if (!loginCheck.empty) {
      return res.status(409).json({ error: 'This Login ID is already taken' });
    }

    const authEmail = (email && String(email).trim().toLowerCase()) || `${cleanLoginId}@prigocrm.in`;

    const userRecord = await adminAuth.createUser({
      email: authEmail,
      password: String(password),
      displayName: String(name).trim(),
      disabled: false,
    });

    const assignedManagerId =
      targetRole === 'manager'
        ? null
        : req.crmUser.role === 'manager'
          ? req.crmUser.uid
          : managerId || null;

    let normalizedDept = normalizeDepartment(department);
    if (!normalizedDept && targetRole === 'telecaller' && assignedManagerId) {
      const mgSnap = await adminDb.collection('users').doc(String(assignedManagerId)).get();
      if (mgSnap.exists) {
        normalizedDept = normalizeDepartment(mgSnap.data()?.department);
      }
    }
    const finalDepartment = normalizedDept || String(department || '').trim();

    const joinedAt = new Date().toLocaleDateString('en-IN', {
      month: 'short',
      year: 'numeric',
    });

    const profileDoc = {
      name: String(name).trim(),
      email: authEmail,
      phone: String(phone).trim(),
      phoneNormalized,
      employeeCode:
        String(employeeCode || '').trim() ||
        `PRG-${targetRole === 'manager' ? 'MG' : 'TC'}-${String(Date.now()).slice(-4)}`,
      loginId: cleanLoginId,
      role: targetRole,
      managerId: assignedManagerId,
      experience: targetRole === 'telecaller' ? experience : null,
      department: finalDepartment,
      city: String(city).trim(),
      whatsappNumber: String(whatsappNumber || phone).trim(),
      shift: String(shift).trim(),
      bio: String(bio).trim(),
      targetMonthly: targetRole === 'telecaller' ? Number(targetMonthly || 10) : null,
      permissions:
        targetRole === 'manager'
          ? permissions || {
              canAddTelecallers: true,
              canReassignLeads: true,
              canReplyWhatsapp: true,
              canExportReports: true,
            }
          : null,
      isActive: true,
      isBlocked: false,
      blockedAt: null,
      releasedAt: null,
      mustChangePassword: true,
      joinedAt,
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    };

    await adminDb.collection('users').doc(userRecord.uid).set(profileDoc);

    // If Admin appoints a new manager with initial unassigned telecallers
    if (
      targetRole === 'manager' &&
      Array.isArray(initialMemberIds) &&
      initialMemberIds.length > 0
    ) {
      const batch = adminDb.batch();
      for (const tcUid of initialMemberIds) {
        const tcRef = adminDb.collection('users').doc(String(tcUid));
        batch.update(tcRef, {
          managerId: userRecord.uid,
          ...(normalizedDept ? { department: normalizedDept } : {}),
          isActive: true,
          releasedAt: null,
          updatedAt: FieldValue.serverTimestamp(),
        });
      }
      await batch.commit();
    }

    return res.status(201).json({
      ok: true,
      user: { uid: userRecord.uid, id: userRecord.uid, ...profileDoc },
    });
  } catch (err) {
    console.error('[CreateUser] Error:', err);
    return res.status(500).json({
      error: err instanceof Error ? err.message : 'Failed to create user',
    });
  }
});

// Reset password (Admin for anyone, Manager for their own telecallers)
usersRouter.post(
  '/users/:uid/password',
  requireAuth,
  requireRole('admin', 'manager'),
  async (req, res) => {
    try {
      const targetUid = String(req.params.uid);
      const newPassword = String(req.body?.password || '');
      if (newPassword.length < 6) {
        return res.status(400).json({ error: 'Password must be at least 6 characters' });
      }

      const targetRef = adminDb.collection('users').doc(targetUid);
      const targetSnap = await targetRef.get();
      if (!targetSnap.exists) {
        return res.status(404).json({ error: 'User not found' });
      }
      const targetData = targetSnap.data();

      if (
        req.crmUser.role === 'manager' &&
        (targetData.role !== 'telecaller' || targetData.managerId !== req.crmUser.uid)
      ) {
        return res.status(403).json({ error: 'You can only reset passwords for your own team' });
      }

      await adminAuth.updateUser(targetUid, { password: newPassword });
      await targetRef.update({
        mustChangePassword: true,
        updatedAt: FieldValue.serverTimestamp(),
      });

      return res.json({ ok: true });
    } catch (err) {
      console.error('[ResetPassword] Error:', err);
      return res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to reset password',
      });
    }
  }
);

// Block / Unblock account (Admin only) — also disables Firebase Auth & revokes sessions
usersRouter.post(
  '/users/:uid/block',
  requireAuth,
  requireRole('admin'),
  async (req, res) => {
    try {
      const targetUid = String(req.params.uid);
      if (targetUid === req.crmUser.uid) {
        return res.status(400).json({ error: 'Admin cannot block themselves' });
      }

      const targetRef = adminDb.collection('users').doc(targetUid);
      const targetSnap = await targetRef.get();
      if (!targetSnap.exists) {
        return res.status(404).json({ error: 'User not found' });
      }
      const willBlock =
        typeof req.body?.isBlocked === 'boolean'
          ? req.body.isBlocked
          : !targetSnap.data().isBlocked;

      const stamp = new Date().toLocaleDateString('en-IN', {
        month: 'short',
        year: 'numeric',
      });

      await targetRef.update({
        isBlocked: willBlock,
        isActive: willBlock ? false : true,
        blockedAt: willBlock ? stamp : null,
        updatedAt: FieldValue.serverTimestamp(),
      });

      await adminAuth.updateUser(targetUid, { disabled: willBlock });
      if (willBlock) {
        await adminAuth.revokeRefreshTokens(targetUid);
      }

      return res.json({ ok: true, isBlocked: willBlock, blockedAt: willBlock ? stamp : null });
    } catch (err) {
      console.error('[BlockUser] Error:', err);
      return res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to update block status',
      });
    }
  }
);
