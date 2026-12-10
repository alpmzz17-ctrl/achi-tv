# ACHİ TV

Sports streaming platform: public website, REST API, admin dashboard, Telegram bot and Telegram Mini App,
with a background worker for notifications. Built with Next.js 16 (App Router), TypeScript, Tailwind CSS,
Motion, Prisma 7 + PostgreSQL, grammY and Zod. UI languages: Uzbek (default), Turkish, English.

**Only licensed streams.** ACHİ TV plays a stream only when the event is live and published and the
stream source has a valid, unexpired license that covers the viewer's territory. Upstream URLs and
provider secrets are encrypted at rest (AES-256-GCM) and never sent to public APIs. There is no
scraping, DRM circumvention or embedding of unauthorized streams.

- Architecture, data model, security: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)
- Deployment (Railway, Docker, Nginx): [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md)
- Backups and restore: [docs/BACKUP.md](docs/BACKUP.md)
- Sports-data and video providers (comparison, pricing, credentials, licences): [docs/PROVIDERS.md](docs/PROVIDERS.md)
- REST API: [docs/API.md](docs/API.md) — live OpenAPI at `/api-docs`
- Visual asset sources and licenses: [ASSETS.md](ASSETS.md)

## Quick start (local)

Requirements: Node.js ≥ 20.19 (22 LTS recommended). No Docker needed — an embedded PostgreSQL is included.

```bash
npm install
cp .env.example .env            # then: npm run keys:generate and paste the keys into .env
npm run db:dev                  # terminal 1: PostgreSQL on localhost:54329
npm run db:deploy && npm run db:seed:samples
npm run dev                     # terminal 2: http://localhost:3000
```

### Development accounts

`npm run db:seed:samples` creates three local-only accounts on the reserved `.test` domain, for the
preview and e2e tests. They are refused in production (`NODE_ENV=production` blocks sample seeding).

| Role | Email | Password |
|---|---|---|
| Super admin | `admin@achi.test` | `dev-admin-pass-2026` |
| Editor | `editor@achi.test` | `dev-editor-pass-2026` |
| Viewer | `viewer@achi.test` | `dev-viewer-pass-2026` |

Sample events are fictional ("Sample Premier League"); the only sample stream is a public CC-BY test
stream. No sample data is created in production.

## Scripts

| Command | Purpose |
|---|---|
| `npm run dev` / `build` / `start` | Next.js development server / production build / production server |
| `npm run db:release` | Apply migrations and seed reference data (Railway pre-deploy step) |
| `npm run worker` | Standalone worker (status automation, reminders, announcements, Telegram delivery, stream health) |
| `npm run bot` | Telegram bot in polling mode (or registers the webhook in webhook mode) |
| `npm run db:deploy` / `db:seed` / `db:seed:samples` | Apply migrations / reference data / development samples |
| `npm run admin:create` | Create or promote an administrator (interactive, password never in shell history) |
| `npm run keys:generate` | Print fresh `ENCRYPTION_KEY`, `PLAYBACK_SIGNING_SECRET`, `TELEGRAM_WEBHOOK_SECRET` |
| `npm run assets:build` | Rebuild optimized images/icons in `public/assets` |
| `npm test` | Unit, component and API integration tests (Vitest) |
| `npm run test:e2e` | Playwright end-to-end tests |
| `npm run typecheck` | TypeScript |

## How-to guides

### 1. Configure the environment
Copy `.env.example` to `.env`. Required: `DATABASE_URL`; in production also `ENCRYPTION_KEY`
(32-byte base64) and `PLAYBACK_SIGNING_SECRET` — generate them with `npm run keys:generate`.
`APP_URL` must be the public https URL in production (on Railway it defaults to `https://$RAILWAY_PUBLIC_DOMAIN`).
Secrets are read only on the server; nothing secret uses a `NEXT_PUBLIC_` variable.

### 2. Create the first administrator
- Locally or with shell access: `npm run admin:create -- --email you@example.com --name "Your Name"`
  (password prompted, hidden) or `npm run admin:create -- --telegram-id 123456789`.
- Without shell access (e.g. on Railway): set `BOOTSTRAP_ADMIN_TELEGRAM_IDS=<your numeric Telegram id>`
  and redeploy, then sign in with Telegram. Or set `BOOTSTRAP_ADMIN_EMAIL` and `BOOTSTRAP_ADMIN_PASSWORD`
  (≥ 12 characters); the account is created once and never overwritten.
  Find your Telegram id by sending `/start` to @userinfobot.

### 3. Connect the Telegram bot
1. Create a bot with @BotFather (`/newbot`) and copy the token.
2. Set `TELEGRAM_BOT_TOKEN` and `TELEGRAM_BOT_USERNAME` (without @).
3. Choose a mode:
   - **webhook** (recommended for hosting, used on Railway): `TELEGRAM_BOT_MODE=webhook` and a
     `TELEGRAM_WEBHOOK_SECRET`. On start the web app registers `APP_URL/api/telegram/webhook`, the
     command list and the Mini App menu button. Telegram's requests are verified with the secret token.
   - **polling** (local/self-hosted): `TELEGRAM_BOT_MODE=polling` and run exactly one `npm run bot`.
4. Commands: `/start /live /scores /today /football /ufc /tennis /basketball /f1 /schedule /favorites /help`.

### 4. Set up the Telegram Mini App
In @BotFather: `/mybots` → your bot → *Bot Settings* → *Configure Mini App* → URL `APP_URL/tg`
(must be https). The menu button is configured automatically. The Mini App signs users in by sending
Telegram's `initData` to `/api/auth/telegram`; the server verifies the HMAC signature with the bot
token and rejects stale data — client-supplied identity is never trusted.
For the website "Log in with Telegram" button, also run `/setdomain` in @BotFather with your domain.

### 5. Import international fixtures and live scores
Admin → **Data feeds** → *Follow a competition*: pick a provider (TheSportsDB, football-data.org,
API-SPORTS), a preset (Champions League, Premier League, La Liga, Bundesliga, Serie A, Ligue 1, World Cup,
UFC, ATP, WTA, NBA, EuroLeague, F1…) and save. The worker imports fixtures, teams, crests and scores and
refreshes live matches every few minutes within each provider's quota. Imported events without a licensed
stream show scores only. Keys and plans: [docs/PROVIDERS.md](docs/PROVIDERS.md).

### 5b. Add a licensed stream source
Admin → **Streams** → *New source*: provider name, kind (`HLS_PUBLIC`, `HLS_SIGNED` with a signing
secret, `HLS_PROXY`, `MUX_SIGNED`, `CLOUDFLARE_SIGNED`, `YOUTUBE` for official channels, `EMBED` for
licensed partner players), the upstream URL (stored encrypted, write-only). Then add a **license**: licensor,
reference, territories (ISO country codes or `WORLD`), validity dates and document link. Sources without
a valid license are never played. Use *Check health* to probe the source.

### 6. Create and publish an event
Admin → **Events** → *New event*: sport, competition, competitors (teams or athletes), start date/time in
any time zone (stored as UTC, shown in each viewer's zone), streams in priority order (automatic failover),
then publish. With *automatic status* the worker switches SCHEDULED → LIVE at kick-off and LIVE → FINISHED
at the end time; any manual change disables automation for that event.

### 7. Send notifications and announcements
Followers of an event, team, athlete, competition or sport are notified when an event is published,
starts soon (per-user lead time), goes live or changes status — in the app inbox and via Telegram.
Admin → **Notifications** composes announcements (by language and sport, send now or scheduled).
Delivery is idempotent (unique per user and notice) and Telegram failures are retried; users who block
the bot are switched off automatically.

### 8. Manage content, languages and legal pages
Admin → **Content**: home hero, promotional banners, footer links and the legal pages (terms, privacy,
copyright, takedown policy) in uz/tr/en. Rights holders use `/takedown`; requests appear in
Admin → **Takedowns** with status tracking and an audit trail.

### 9. Run the tests
```bash
npm run db:dev                     # integration tests use the separate achi_tv_test database
npm test                           # 156 unit + component + API integration tests
npm run test:e2e                   # Playwright (starts/reuses the dev server)
E2E_BASE_URL=https://your-app.up.railway.app npx playwright test tests/e2e/public.spec.ts
```

### 10. Deploy
- **Railway** (production): the `web` service builds the `Dockerfile` from this GitHub repository and
  redeploys on every push to `master`; a Railway PostgreSQL service holds the data, a volume keeps uploads.
  Migrations and reference data run as the pre-deploy step. Full steps: [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md#railway).
- **Docker / VPS**: `docker compose up -d --build` then `docker compose run --rm migrate`
  (PostgreSQL, Redis, web, worker, optional polling bot, Nginx).

## Roles

| Role | Can |
|---|---|
| User | watch, favorites, reminders, inbox, profile |
| Editor | events (create/edit/publish/status), catalog, categories, media, editorial content, view stream sources (masked), analytics |
| Admin | everything editors can, plus users, stream sources and licenses, notifications, takedowns, settings, audit log, archive/delete |
| Super admin | everything, including role management and permanent deletion |

## Not included / requires your credentials

- **Telegram** — bot token from @BotFather (everything else is ready).
- **Object storage for uploads in production** — set `STORAGE_DRIVER=s3` with any S3-compatible bucket
  (Cloudflare R2, AWS S3, Backblaze B2). Hosts with an ephemeral filesystem
  lose locally stored uploads on every deploy (on Railway mount a volume at `/app/uploads`).
- **Licensed streams** — provider URLs and licenses from your rights holders (see docs/PROVIDERS.md).
- **Sports data keys** — `FOOTBALL_DATA_API_KEY`, `API_SPORTS_KEY`, optional TheSportsDB premium.
- **Geo-restriction** — set `GEO_COUNTRY_HEADER` to a header your CDN provides (e.g. `cf-ipcountry`).
- **Redis** — optional; enables shared cache and rate limits across several web instances.
- **Official logo** — the current brand mark is a temporary typographic treatment (see ASSETS.md).
