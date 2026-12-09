# REST API

Interactive reference (Swagger UI): **`/api-docs`** · OpenAPI document: **`/api/openapi.json`**.

## Conventions
- JSON in and out. Success: `{ "ok": true, "data": …, "meta"?: { page, pageSize, total, … } }`.
  Error: `{ "ok": false, "error": { "code", "message", "details"? } }` with HTTP 400/401/403/404/409/422/429/500.
  Validation errors (422) list `details: [{ path, message }]`.
- Auth: `achi_session` httpOnly cookie (website) or `Authorization: Bearer <token>` (Mini App, from
  `POST /api/auth/telegram`). Cookie-authenticated writes must come from the same origin (CSRF check).
- Rate limits return 429 with `Retry-After`. Locale via `?locale=uz|tr|en`, profile, cookie or `Accept-Language`.
- Paginated lists accept `page` and `pageSize` (≤ 100).

## Public
| Method | Path | Description |
|---|---|---|
| GET | `/api/health` | liveness/readiness (DB, Redis, Telegram configured, worker mode) |
| GET | `/api/categories`, `/api/categories/:slug` | sport categories with live/upcoming counts |
| GET | `/api/competitions` | competitions (filter by sport) |
| GET | `/api/events` | events: `q`, `sport`, `status`, `from`, `to`, pagination |
| GET | `/api/events/live`, `/today`, `/upcoming`, `/schedule` | curated lists (schedule by day and time zone) |
| GET | `/api/events/:idOrSlug` | event detail with stream summaries (provider and label only, never URLs) |
| GET | `/api/events/:id/playback` | authorized playback URL (see ARCHITECTURE › Playback authorization) |
| POST | `/api/events/:id/view` | count a view (once per viewer per 30 min) |
| POST | `/api/events/:id/playback-error` | player error report (for stream monitoring) |
| GET | `/api/search` | events, teams, athletes, competitions, sports |
| POST | `/api/takedown` | copyright takedown request (sworn statement required) |
| GET | `/api/stream/:token/*` | HLS proxy for `HLS_PROXY` sources (signed, short-lived token) |

## Account
| Method | Path | Description |
|---|---|---|
| POST | `/api/auth/register`, `/api/auth/login`, `/api/auth/logout` | email accounts |
| GET / PATCH | `/api/auth/me` | current user / update name, locale, time zone, avatar |
| POST | `/api/auth/telegram` | `{ initData }` (Mini App) or `{ widget }` (Login Widget) — verified server-side |
| POST | `/api/auth/telegram/link` | link a Telegram account to the signed-in user |
| GET / POST | `/api/favorites`; DELETE `/api/favorites/:targetId?targetType=` | favorites (event, team, athlete, competition, sport) |
| GET / POST / DELETE | `/api/notifications/subscribe` | follow / reminders |
| GET | `/api/notifications` | inbox (`meta.unread`) |
| POST | `/api/notifications/read` | `{ ids: [...] }` or `{ ids: "all" }` |
| GET / PUT | `/api/notifications/preferences` | notification types, Telegram on/off, reminder lead time |
| POST | `/api/media` | image upload (multipart; avatars for users, media for staff) |

## Admin (permission in brackets)
| Path | Methods |
|---|---|
| `/api/admin/dashboard` | GET [analytics:read] |
| `/api/admin/events`, `/:id`, `/:id/status`, `/:id/publish`, `/:id/restore` | GET [events:read], POST/PUT [events:write], publish [events:publish], DELETE archive [events:delete], `?purge=1` super admin |
| `/api/admin/categories`, `/reorder`, `/:id` | [catalog:write] |
| `/api/admin/catalog/:kind(/:id)` — competitions, teams, athletes | [catalog:write] |
| `/api/admin/streams`, `/:id`, `/:id/check`, `/:id/licenses(/:licenseId)` | GET [streams:read], writes [streams:write] |
| `/api/admin/playback-errors` | GET [streams:read] |
| `/api/admin/users`, `/:id` | GET [users:read], PATCH role/status [users:write] |
| `/api/admin/roles` | GET [users:read] |
| `/api/admin/announcements`, `/:id/:action(send|cancel)` | [notifications:send] |
| `/api/admin/content/banners(/:id)`, `/content/pages(/:slug)` | [content:write] |
| `/api/admin/settings` | GET/PUT — editorial keys [content:write], platform policy [settings:write] |
| `/api/admin/takedowns(/:id)` | [takedown:manage] |
| `/api/admin/activity` | GET [audit:read] |
| `/api/telegram/webhook` | Telegram only (secret token header) |
