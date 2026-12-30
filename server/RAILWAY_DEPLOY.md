# Prigo CRM Server — Railway Production Deploy Guide

This `server/` runs **everything that would otherwise require Firebase Blaze (paid card)**:
- Meta WhatsApp Cloud API webhook (`GET/POST /api/whatsapp/webhook`)
- Outbound WhatsApp replies & broadcasts (`/api/whatsapp/send`, `/api/whatsapp/broadcast`)
- Incoming Meta media download → ImageKit upload + signed browser upload auth (`/api/imagekit/auth`)
- Firebase Admin user management (`/api/users`, `/api/users/:uid/password`, `/api/users/:uid/block`, `/api/auth/resolve-login`)
- Future Phase 2 AI Chatbot hook (`GEMINI_API_KEY`)

## 1. Deploy `server/` on Railway
1. Push your repo to GitHub (confirm `.env` and `serviceAccountKey.json` are **NOT** pushed — `.gitignore` excludes them).
2. In Railway: **New Project → Deploy from GitHub repo** → select your repo.
3. Open **Settings → Root Directory** → set to `server`.
4. Railway will auto-detect `server/Dockerfile` and `server/railway.json` (health check: `/api/health`).
5. Open **Variables** and add every key from `server/.env.example`.
   - For `FIREBASE_SERVICE_ACCOUNT_JSON`: download `serviceAccountKey.json` from Firebase Console → `prigo-crm-42072` → Project Settings → Service Accounts → Generate new private key, and paste either the **raw single-line JSON** or its base64 output:
     ```bash
     base64 -i serviceAccountKey.json | tr -d '\n'
     ```
6. Open **Settings → Networking → Generate Domain** to get your live HTTPS URL (e.g. `https://prigo-crm-server-production.up.railway.app`).
7. Set `PUBLIC_BASE_URL` in Railway Variables to that HTTPS URL.
8. Verify: open `https://YOUR-RAILWAY-URL/api/health` — confirm:
   - `firebaseAdminReady: true`
   - `whatsappApiConfigured: true`
   - `imagekitConfigured: true` (once ImageKit keys are added)

## 2. Connect Meta WhatsApp Webhook
In Meta Developers → App `Prigo` → WhatsApp → **Configuration / Step 2. Production setup → Configure Webhooks**:
- **Callback URL:** `https://YOUR-RAILWAY-URL/api/whatsapp/webhook`
- **Verify token:** value of `WHATSAPP_WEBHOOK_VERIFY_TOKEN` (`prigo_wa_verify_2026`)
- Click **Verify and save** → **Subscribe** to `messages` field.

## 3. Connect & Deploy Frontend (Firebase Hosting — Free Spark)
In root `.env`, set:
```env
VITE_API_BASE_URL=https://YOUR-RAILWAY-URL
```
Then build & deploy frontend to free Firebase Hosting:
```bash
npm run build
npx -y firebase-tools@latest deploy --only hosting --project prigo-crm-42072
```
*(Add your final custom domain to `CORS_ORIGIN` in Railway Variables if you attach one.)*
