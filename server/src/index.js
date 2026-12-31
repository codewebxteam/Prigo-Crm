import cors from 'cors';
import express from 'express';
import {
  config,
  isImageKitConfigured,
  isWhatsAppConfigured,
} from './config.js';
import { getAdminInitError, isAdminInitialized } from './firebaseAdmin.js';
import { usersRouter } from './routes/users.js';
import { whatsappRouter } from './routes/whatsapp.js';

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);

const allowedOrigins = config.corsOrigin
  .split(',')
  .map((o) => o.trim().replace(/\/$/, ''))
  .filter(Boolean);

app.use(
  cors({
    origin: (origin, callback) => {
      // Allow server-to-server calls (Meta webhooks, curl, Railway health checks)
      if (!origin) return callback(null, true);
      const clean = origin.replace(/\/$/, '');
      if (
        allowedOrigins.includes('*') ||
        allowedOrigins.includes(clean) ||
        (config.nodeEnv !== 'production' && clean.startsWith('http://localhost:'))
      ) {
        return callback(null, true);
      }
      return callback(new Error(`CORS blocked origin: ${origin}`));
    },
    credentials: true,
  })
);

// Preserve rawBody for optional Meta X-Hub-Signature-256 webhook verification
app.use(
  express.json({
    limit: '5mb',
    verify: (req, _res, buf) => {
      req.rawBody = buf;
    },
  })
);

app.get('/', (_req, res) => {
  res.json({
    ok: true,
    service: 'Prigo CRM Server',
    health: '/api/health',
    webhook: '/api/whatsapp/webhook',
    privacyPolicy: '/privacy-policy',
    terms: '/terms',
    dataDeletion: '/data-deletion',
  });
});

function renderLegalPage(title, bodyHtml) {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>${title} — Prigo CRM</title>
  <style>
    body{font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;background:#f0f2f5;color:#111b21;margin:0;padding:24px}
    .card{max-width:760px;margin:0 auto;background:#fff;border-radius:16px;padding:32px;box-shadow:0 1px 4px rgba(0,0,0,.08)}
    h1{color:#008069;margin-top:0;font-size:24px}
    h2{font-size:16px;margin-top:24px;color:#075E54}
    p,li{line-height:1.6;font-size:14px;color:#3b4a54}
    .meta{font-size:12px;color:#667781;margin-bottom:20px}
    a{color:#008069}
  </style>
</head>
<body>
  <div class="card">
    <h1>${title}</h1>
    <p class="meta">Effective Date: December 31, 2026 &bull; MK Jantabazar Equipment Private Limited (Janta Solar / Prigo Energy)</p>
    ${bodyHtml}
    <h2>Contact</h2>
    <p>Email: <a href="mailto:manishkasia029@gmail.com">manishkasia029@gmail.com</a><br/>
    Phone: +91 99369 92282<br/>
    Location: Kasia, Kushinagar, Uttar Pradesh, India</p>
  </div>
</body>
</html>`;
}

app.get('/privacy-policy', (_req, res) => {
  res.type('html').send(
    renderLegalPage(
      'Privacy Policy',
      `<p>Prigo Energy / Janta Solar (operated by MK Jantabazar Equipment Private Limited) respects your privacy. This policy explains how we collect and use information when you contact us through WhatsApp Cloud API or our Prigo CRM platform.</p>
      <h2>Information We Collect</h2>
      <ul>
        <li>Your WhatsApp name, phone number, and messages (including images, videos, or PDFs you share) when you inquire about Solar Rooftop Systems, Commercial RO Systems, or Mineral Water Plants.</li>
        <li>Internal team account details (name, email, phone, role) for authorized sales staff using Prigo CRM.</li>
      </ul>
      <h2>How We Use Information</h2>
      <ul>
        <li>To respond to customer inquiries, share quotations/brochures, schedule follow-ups, and provide installation or support services.</li>
        <li>To maintain service history and improve response quality. We do not sell or rent personal data to third parties.</li>
      </ul>
      <h2>Data Storage &amp; Security</h2>
      <p>Customer chat records are stored securely on Google Firebase Cloud Firestore with role-based access controls, and media attachments are hosted securely via ImageKit. You may request deletion of your data at any time via our <a href="/data-deletion">Data Deletion page</a>.</p>`
    )
  );
});

app.get('/terms', (_req, res) => {
  res.type('html').send(
    renderLegalPage(
      'Terms of Service',
      `<p>By messaging Prigo Energy / Janta Solar (MK Jantabazar Equipment Private Limited) on WhatsApp or using Prigo CRM, you agree to these terms.</p>
      <ul>
        <li>WhatsApp communication is used strictly for customer inquiries, quotations, order updates, and after-sales support for Solar Rooftop Systems, Commercial RO Systems, and Mineral Water Plants.</li>
        <li>Access to Prigo CRM is restricted to authorized employees and partners. Misuse or unauthorized access is prohibited.</li>
        <li>Quotations and pricing shared over WhatsApp are subject to final technical survey and written invoice confirmation.</li>
      </ul>`
    )
  );
});

app.get('/data-deletion', (_req, res) => {
  res.type('html').send(
    renderLegalPage(
      'User Data Deletion Instructions',
      `<p>If you want your phone number, chat history, or media attachments deleted from Prigo CRM (MK Jantabazar Equipment Private Limited — Janta Solar / Prigo Energy), follow either option below:</p>
      <ol>
        <li>Send an email to <a href="mailto:manishkasia029@gmail.com">manishkasia029@gmail.com</a> with the subject <strong>"WhatsApp Data Deletion Request"</strong> and include your WhatsApp phone number.</li>
        <li>Or send <strong>"DELETE MY DATA"</strong> to our official WhatsApp support number (+91 99369 92282).</li>
      </ol>
      <p>Verified deletion requests are completed within 7 business days.</p>`
    )
  );
});

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    service: 'Prigo CRM Server',
    env: config.nodeEnv,
    firebaseProjectId: config.firebaseProjectId,
    firebaseAdminReady: isAdminInitialized(),
    firebaseAdminError: isAdminInitialized() ? null : getAdminInitError(),
    whatsappApiConfigured: isWhatsAppConfigured(),
    webhookSignatureEnabled: Boolean(config.whatsapp.appSecret.trim()),
    imagekitConfigured: isImageKitConfigured(),
    aiConfigured: Boolean(config.geminiApiKey.trim()),
    webhookUrl: config.publicBaseUrl
      ? `${config.publicBaseUrl}/api/whatsapp/webhook`
      : null,
  });
});

app.use('/api/whatsapp', whatsappRouter);
app.use('/api', usersRouter);

app.use((_req, res) => {
  res.status(404).json({ error: 'API route not found' });
});

app.use((err, _req, res, _next) => {
  console.error('[Server] Error:', err?.message || err);
  res.status(500).json({ error: err?.message || 'Internal server error' });
});

const server = app.listen(config.port, '0.0.0.0', () => {
  console.log(`\n🚀 Prigo CRM Server listening on http://0.0.0.0:${config.port}`);
  console.log(`   Health check:       /api/health`);
  console.log(`   WhatsApp Webhook:   /api/whatsapp/webhook`);
  console.log(`   Firebase Project:   ${config.firebaseProjectId}`);
  console.log(`   Firebase Admin:     ${isAdminInitialized() ? 'READY' : 'MISSING CREDENTIALS'}`);
  console.log(`   WhatsApp API:       ${isWhatsAppConfigured() ? 'CONFIGURED' : 'MISSING TOKEN'}`);
  console.log(`   ImageKit:           ${isImageKitConfigured() ? 'CONFIGURED' : 'NOT SET YET'}\n`);
});

function shutdown(signal) {
  console.log(`[Server] Received ${signal}, shutting down gracefully...`);
  server.close(() => process.exit(0));
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
