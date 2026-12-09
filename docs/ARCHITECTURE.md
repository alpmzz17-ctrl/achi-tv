# Architecture

```mermaid
flowchart LR
  subgraph Clients
    W[Website / PWA]
    M[Telegram Mini App /tg]
    T[Telegram users]
    A[Admin /admin]
  end
  subgraph "Next.js server (web)"
    P[Pages - React Server Components]
    API[REST API /api/*]
    WH[/api/telegram/webhook/]
    PX[HLS proxy /api/stream/*]
    EW[(embedded worker - optional)]
  end
  BOT[Bot process - polling mode]
  WK[Worker process]
  DB[(PostgreSQL)]
  R[(Redis - optional)]
  S3[(S3-compatible storage - optional)]
  CDN[Licensed stream providers]
  TG[Telegram Bot API]

  W --> P & API
  M --> P & API
  A --> P & API
  T --> TG --> WH
  TG <--> BOT
  API --> DB
  API --> R
  API --> S3
  PX --> CDN
  WK --> DB
  WK --> TG
  EW --> DB
  BOT --> DB
```

- **One codebase, three entry points**: the Next.js server (site, API, admin, Mini App, Telegram
  webhook), `src/worker` (scheduled jobs) and `src/bot` (polling bot). On single-service hosting the
  worker runs inside the web process (`RUN_WORKER_IN_WEB=true`) and the bot uses the webhook.
- **Single active worker**: a PostgreSQL session advisory lock (`pg_try_advisory_lock`) elects one
  runner; other instances stand by. Notifications have a unique `(userId, dedupeKey)` constraint,
  so re-running a job can never send a duplicate.
- **Services layer** (`src/server/services`) holds business rules; route handlers only parse input
  (Zod), check permissions and map errors to the JSON envelope `{ ok, data, meta }` / `{ ok: false, error }`.

## Data model

```mermaid
erDiagram
  Role ||--o{ User : has
  User ||--o{ Session : "signs in"
  User ||--|| UserPreference : "notification settings"
  User ||--o{ Favorite : saves
  User ||--o{ NotificationSubscription : follows
  User ||--o{ Notification : receives
  User ||--o{ ViewHistory : watches
  User ||--o{ AdminActivity : "audit trail"
  SportCategory ||--o{ Competition : groups
  SportCategory ||--o{ Team : ""
  SportCategory ||--o{ Athlete : ""
  SportCategory ||--o{ Event : ""
  Competition ||--o{ Event : ""
  Event ||--o{ EventParticipant : competitors
  Team ||--o{ EventParticipant : ""
  Athlete ||--o{ EventParticipant : ""
  Event ||--o{ EventStream : "ordered sources"
  StreamSource ||--o{ EventStream : ""
  StreamSource ||--o{ ContentLicense : "licensed by"
  StreamSource ||--o{ StreamHealthCheck : monitored
  StreamSource ||--o{ PlaybackError : reported
  Announcement ||--o{ Notification : "fans out"
  Event ||--o{ Notification : ""
  MediaAsset ||--o{ Event : image
  Banner }o--|| MediaAsset : image
  ContentPage { string slug }
  SystemSetting { string key }
  TakedownRequest { string status }
```

## Playback authorization

`GET /api/events/:id/playback` returns a URL only if **all** hold:
1. the event is published (or the caller has `events:read` and asks for a preview) and LIVE;
2. the source is enabled and has a license valid now whose territories include the viewer's country
   (`GEO_COUNTRY_HEADER`, or `WORLD`);
3. sign-in is present when the platform requires it (`playback.requireAuth`).

Sources are tried by priority, skipping OFFLINE ones (failover). `HLS_SIGNED` URLs get a short-lived
HMAC token; `HLS_PROXY` manifests are rewritten so every segment goes through `/api/stream/<token>`
and the upstream URL never reaches the browser. Responses are `Cache-Control: no-store`.

## Security

| Concern | Implementation |
|---|---|
| Passwords | argon2id (`@node-rs/argon2`) |
| Sessions | random 256-bit tokens, SHA-256 hashed in the DB, httpOnly + SameSite=Lax + Secure cookie; Bearer tokens for the Mini App |
| CSRF | state-changing requests with a session cookie must carry a same-site `Origin` |
| Telegram identity | `initData` and Login Widget HMAC verified server-side with the bot token, max age enforced |
| Telegram webhook | `X-Telegram-Bot-Api-Secret-Token` compared in constant time |
| RBAC | permission strings per role (USER, EDITOR, ADMIN, SUPER_ADMIN); checked in every admin route and page; super admins protected from lower roles |
| Rate limits | per route and client IP (Redis or in-memory); edge limit in Nginx |
| Secrets at rest | stream URLs and signing secrets AES-256-GCM encrypted (`ENCRYPTION_KEY`) |
| Audit | every admin write is recorded in `AdminActivity` with actor, entity and IP |
| Headers | CSP, X-Frame-Options/frame-ancestors (Mini App allows Telegram origins only), nosniff, Referrer-Policy, Permissions-Policy |
| Uploads | type sniffing, size limits, sharp re-encoding, random keys |
| Markdown | admin pages rendered to React elements only (no raw HTML, http/https/mailto/relative links only) |

## Internationalization

Dictionaries in `src/lib/i18n` (uz default, tr, en). The locale comes from the user profile, the
`achi_locale` cookie or `Accept-Language`. Times are stored in UTC and rendered in the viewer's time zone
(detected in the browser, stored in the profile). Uzbek dates are formatted from CLDR names in code
because several browsers ship without Uzbek ICU data. The admin dashboard is English-only.
