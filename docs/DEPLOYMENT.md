# Deployment

## Render

`render.yaml` (Blueprint) defines:

| Resource | Plan in the blueprint | Notes |
|---|---|---|
| Web service `achi-tv` (Node 22) | free | site, API, admin, Mini App, Telegram webhook, embedded worker |
| PostgreSQL | external (`DATABASE_URL`) | Neon / Supabase free tier or any PostgreSQL 15+; a Render Postgres block is included, commented out, in `render.yaml` |

**Database URL.** Use a direct or session-mode connection string — migrations and the worker use
PostgreSQL session advisory locks, which transaction-mode poolers do not support:
- **Neon**: *Connection string* with *Connection pooling* switched **off** (host without `-pooler`).
- **Supabase**: *Connect* → *Session pooler* (port 5432).
- **Render Postgres**: the *Internal Database URL*.

Build: `npm ci --include=dev && npm run build` · Start: `npm run start:render` (runs
`prisma migrate deploy`, seeds reference data idempotently, then `next start` on `$PORT`) ·
Health check: `/api/health` (reports database, Redis, Telegram configuration and worker mode, never secret values).

### Steps
1. Push the repository to GitHub (private is fine).
2. Render dashboard → **New → Blueprint** → connect GitHub and select the repository → **Apply**.
3. Render generates `ENCRYPTION_KEY`, `PLAYBACK_SIGNING_SECRET` and `TELEGRAM_WEBHOOK_SECRET`.
   `APP_URL` defaults to the service URL (`RENDER_EXTERNAL_URL`); set it explicitly if you add a custom domain.
4. When asked for the `sync: false` variables, enter what you have and leave the rest empty:

| Variable | What to enter |
|---|---|
| `DATABASE_URL` | **required** — PostgreSQL connection string (see above) |
| `TELEGRAM_BOT_TOKEN` | token from @BotFather (secret) |
| `TELEGRAM_BOT_USERNAME` | bot username without `@` |
| `BOOTSTRAP_ADMIN_TELEGRAM_IDS` | your numeric Telegram user id (comma-separate several) |
| `BOOTSTRAP_ADMIN_EMAIL`, `BOOTSTRAP_ADMIN_PASSWORD` | optional email super admin (password ≥ 12 chars) |
| `FOOTBALL_DATA_API_KEY` | optional — free football-data.org key (UCL, top-5 leagues, World Cup) |
| `API_SPORTS_KEY` | optional — API-SPORTS key (football, NBA/EuroLeague, MMA; free 100 requests/day) |
| `THESPORTSDB_API_KEY` | optional — TheSportsDB premium key; empty uses the free public key |
| `EMBED_ALLOWED_HOSTS` | optional — hosts of licensed partner players for `EMBED` sources |

Provider keys are server-only and can be added later (Environment → Save → redeploy). Details,
pricing and licensing: [PROVIDERS.md](PROVIDERS.md). `DATA_SYNC_ENABLED=false` pauses all imports.

### Connecting the Telegram bot token later
1. Render → `achi-tv` service → **Environment** → set `TELEGRAM_BOT_TOKEN` and `TELEGRAM_BOT_USERNAME`
   (and `BOOTSTRAP_ADMIN_TELEGRAM_IDS` with your Telegram id) → **Save, rebuild and deploy**.
2. On start the server registers the webhook `https://<service>.onrender.com/api/telegram/webhook` with the
   secret token, the command list and the Mini App menu button.
3. Check: `https://<service>.onrender.com/api/health` shows `"telegram": {"configured": true, "mode": "webhook", ...}`;
   send `/start` to the bot.
4. @BotFather → *Bot Settings* → *Configure Mini App* → `https://<service>.onrender.com/tg`, and
   `/setdomain` → `<service>.onrender.com` for the website login button.

Only one process handles updates (the webhook), so there are no duplicate bot instances; do not run
`npm run bot` in polling mode against the same token at the same time.

### Free-plan limits and upgrades
- The free web service sleeps after ~15 minutes without traffic. A Telegram message or visit wakes it
  (first response ≈ 1 minute); scheduled reminders run once it is awake. For reliable reminders use a
  paid instance (always on), or add a separate **Background Worker** running `npm run worker`
  (the advisory lock prevents double processing).
- The filesystem is ephemeral: configure S3-compatible storage (`STORAGE_DRIVER=s3`, `S3_*`) before
  uploading images in production.
- Optional Redis: create a Render Key Value instance and set `REDIS_URL` (needed only with several web instances).

## Docker Compose (VPS)

```bash
cp .env.example .env      # set POSTGRES_PASSWORD, APP_URL (https), keys from `npm run keys:generate`
docker compose up -d --build
docker compose run --rm migrate
docker compose --profile bot up -d bot   # only with TELEGRAM_BOT_MODE=polling
```

Nginx (`nginx/nginx.conf`) listens on port 80; terminate TLS in front of it (Caddy, a load balancer or
Cloudflare) — Telegram requires https. Create an admin with
`docker compose run --rm web npx tsx scripts/create-admin.ts --email you@example.com --name "You"`.

## Production checklist
- `NODE_ENV=production`, `APP_URL` https, `TRUST_PROXY=true` behind a proxy.
- `ENCRYPTION_KEY` backed up securely — encrypted stream URLs cannot be recovered without it.
- Database backups scheduled ([BACKUP.md](BACKUP.md)).
- S3 storage configured for uploads.
- Licensed stream sources with license records only.
