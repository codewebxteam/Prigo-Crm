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
  });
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
