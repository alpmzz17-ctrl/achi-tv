# Deployment

## Railway

Production runs on Railway, project **achi-tv**, environment `production`:

| Service | Source | Role |
|---|---|---|
| `web` | GitHub `alpmzz17-ctrl/achi-tv`, branch `master`, `Dockerfile` | site, API, admin, Mini App, Telegram webhook, embedded worker (`RUN_WORKER_IN_WEB=true`) |
| `Postgres` | Railway PostgreSQL template (volume `/var/lib/postgresql/data`) | database, reached over the private network |
| volume `uploads` | mounted on `web` at `/app/uploads` | uploaded images (local storage driver) |

Redis is not needed with one `web` replica (the cache falls back to memory and the worker uses
PostgreSQL advisory locks). Add a Railway Redis service and set `REDIS_URL=${{Redis.REDIS_URL}}` only
when scaling `web` to several replicas.

### Service settings (`web`)
Railway's Config-as-Code files (`railway.json`) are deprecated and cannot be enabled on new services,
so these settings live on the service (dashboard → `web` → *Settings*):

| Setting | Value |
|---|---|
| Builder | Dockerfile (`/Dockerfile`, detected automatically) |
| Start command | image default: `node server.js` (Next.js standalone, listens on `$PORT`) |
| Pre-deploy command | `npx prisma migrate deploy && npx tsx prisma/seed.ts` (same as `npm run db:release`) |
| Health check | `/api/health`, timeout 180 s |
| Restart policy | on failure, 5 retries |
| Public networking | generated domain → port 3000 |
| Region | EU West (Amsterdam), same as `Postgres` |
| Auto-deploy | on push to `master` (GitHub integration) |

The pre-deploy step runs before every new deployment takes traffic: migrations are applied, reference
data (sports, settings, bootstrap admins) is seeded idempotently, and a failing migration stops the
rollout while the previous deployment keeps serving.

### Variables (`web`)
Set on the service; never committed. `${{Postgres.DATABASE_URL}}` is a Railway reference to the
private connection string of the database service.

| Variable | Value | Secret |
|---|---|---|
| `DATABASE_URL` | `${{Postgres.DATABASE_URL}}` | reference |
| `APP_URL` | `https://<generated>.up.railway.app` (or your custom domain); falls back to `https://$RAILWAY_PUBLIC_DOMAIN` | no |
| `NODE_ENV` | `production` | no |
| `PORT` | `3000` | no |
| `TRUST_PROXY` | `true` | no |
| `RUN_WORKER_IN_WEB` | `true` | no |
| `TELEGRAM_BOT_MODE` | `webhook` | no |
| `DEFAULT_LOCALE` / `DEFAULT_TIMEZONE` / `LOG_LEVEL` | `uz` / `Asia/Tashkent` / `info` | no |
| `UPLOAD_DIR` | `/app/uploads` | no |
| `RAILWAY_RUN_UID` | `0` (volumes are mounted as root; the image's `app` user could not write to it) | no |
| `ENCRYPTION_KEY` | 32-byte base64 — `npm run keys:generate`; **back it up**, encrypted stream URLs depend on it | yes |
| `PLAYBACK_SIGNING_SECRET` | random, from `npm run keys:generate` | yes |
| `TELEGRAM_WEBHOOK_SECRET` | random, from `npm run keys:generate` | yes |
| `TELEGRAM_BOT_TOKEN` | from @BotFather — entered by the owner | yes |
| `TELEGRAM_BOT_USERNAME` | bot username without `@` | no |
| `BOOTSTRAP_ADMIN_TELEGRAM_IDS` | your numeric Telegram id(s) | no |
| `BOOTSTRAP_ADMIN_EMAIL` / `BOOTSTRAP_ADMIN_PASSWORD` | optional email super admin (password ≥ 12 chars) | password |
| `FOOTBALL_DATA_API_KEY` / `API_SPORTS_KEY` / `THESPORTSDB_API_KEY` | optional sports-data keys ([PROVIDERS.md](PROVIDERS.md)) | yes |
| `EMBED_ALLOWED_HOSTS` | optional hosts of licensed partner players (`EMBED` sources) | no |
| `S3_*`, `STORAGE_DRIVER=s3` | optional object storage instead of the volume | keys |

No secret uses a `NEXT_PUBLIC_` prefix; all of them are read on the server only.

### Connecting the Telegram bot
1. Railway → `web` → *Variables* → add `TELEGRAM_BOT_TOKEN`, `TELEGRAM_BOT_USERNAME` and
   `BOOTSTRAP_ADMIN_TELEGRAM_IDS` → *Deploy* the staged changes.
2. On start the server registers `APP_URL/api/telegram/webhook` (with the secret token), the command list
   and the Mini App menu button.
3. Check `APP_URL/api/health`: `"telegram": {"configured": true, "mode": "webhook", ...}`; send `/start`.
4. @BotFather → *Bot Settings* → *Configure Mini App* → `APP_URL/tg`, and `/setdomain` → the Railway host
   for the website login button.

Only the webhook handles updates; do not run `npm run bot` in polling mode with the same token.

### Optional separate worker
The worker runs inside `web`. To move it out, create a second service from the same repository with the
start command `npx tsx src/worker/index.ts`, the same variables (`DATABASE_URL`, `ENCRYPTION_KEY`, bot
token…), no public domain, and set `RUN_WORKER_IN_WEB=false` on `web`. The advisory lock prevents double
processing during the switch.

### Database
- Backups: Railway → `Postgres` → *Backups* (schedule on paid plans) and [BACKUP.md](BACKUP.md).
- Local access: `railway connect Postgres` (Railway CLI); never paste the URL into the repository.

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
- Persistent storage for uploads (Railway volume or S3).
- Licensed stream sources with license records only.
