import { config, isWhatsAppConfigured } from './config.js';
import { adminAuth, adminDb, FieldValue, isAdminInitialized } from './firebaseAdmin.js';
import { normalizeIndianPhone } from './services/whatsappService.js';

if (!isAdminInitialized() || !adminAuth || !adminDb) {
  console.error(
    '❌ Firebase Admin not initialized. Save serviceAccountKey.json in project root (or set FIREBASE_SERVICE_ACCOUNT_JSON) and retry.'
  );
  process.exit(1);
}

const adminName = (process.env.ADMIN_NAME || '').trim();
const adminEmail = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
const adminPhone = (process.env.ADMIN_PHONE || '').trim();
const adminLoginId = (process.env.ADMIN_LOGIN_ID || 'admin').trim().toLowerCase();
const adminPassword = process.env.ADMIN_PASSWORD || '';

if (!adminName || !adminEmail || !adminPhone || !adminPassword) {
  console.error(
    '❌ Missing required env vars. Run like:\n' +
      '   ADMIN_NAME="Your Name" ADMIN_EMAIL="you@domain.com" ADMIN_PHONE="+91 9XXXXXXXXX" ADMIN_LOGIN_ID="admin" ADMIN_PASSWORD="StrongPassword" npm run create-admin'
  );
  process.exit(1);
}

if (adminPassword.length < 6) {
  console.error('❌ ADMIN_PASSWORD must be at least 6 characters.');
  process.exit(1);
}

const phoneNormalized = normalizeIndianPhone(adminPhone);
if (phoneNormalized.length !== 10) {
  console.error('❌ ADMIN_PHONE must contain a valid 10-digit Indian phone number.');
  process.exit(1);
}

async function run() {
  let uid;
  try {
    const existing = await adminAuth.getUserByEmail(adminEmail);
    uid = existing.uid;
    console.log(`ℹ️  Found existing Auth user for ${adminEmail} (${uid}). Updating CRM profile...`);
  } catch {
    const created = await adminAuth.createUser({
      email: adminEmail,
      password: adminPassword,
      displayName: adminName,
      disabled: false,
    });
    uid = created.uid;
  }

  const now = FieldValue.serverTimestamp();
  const joinedAt = new Date().toLocaleDateString('en-IN', {
    month: 'short',
    year: 'numeric',
  });

  await adminDb
    .collection('users')
    .doc(uid)
    .set(
      {
        name: adminName,
        email: adminEmail,
        phone: adminPhone,
        phoneNormalized,
        employeeCode: 'PRG-AD-01',
        loginId: adminLoginId,
        role: 'admin',
        companyName: 'Prigo CRM',
        managerId: null,
        department: 'Executive',
        city: '',
        whatsappNumber: adminPhone,
        shift: 'Full Access • Super Admin',
        bio: '',
        isActive: true,
        isBlocked: false,
        mustChangePassword: false,
        joinedAt,
        createdAt: now,
        updatedAt: now,
      },
      { merge: true }
    );

  // Initialize non-secret global settings using real .env WhatsApp IDs (no dummy data)
  await adminDb
    .collection('settings')
    .doc('global')
    .set(
      {
        roundRobinActiveOnly: true,
        keepExistingOwnerOnReply: true,
        notifyManagerOnReassign: true,
        enterToSend: true,
        appendSignature: false,
        signatureText: '',
        aiEnabled: false,
        aiAutoReply: false,
        whatsappConfig: {
          displayNumber: '',
          phoneNumberId: config.whatsapp.phoneNumberId || '',
          wabaId: config.whatsapp.wabaId || '',
          webhookUrl: config.publicBaseUrl
            ? `${config.publicBaseUrl}/api/whatsapp/webhook`
            : '',
          isConnected: isWhatsAppConfigured(),
        },
        updatedAt: now,
      },
      { merge: true }
    );

  console.log('\n✅ Production Admin account ready!');
  console.log(`   UID:      ${uid}`);
  console.log(`   Login ID: ${adminLoginId}`);
  console.log(`   Email:    ${adminEmail}\n`);
}

run().catch((err) => {
  console.error('❌ Failed to create admin:', err);
  process.exit(1);
});
