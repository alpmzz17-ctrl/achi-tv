# Sports data and video providers

ACHİ TV is an international sports platform. It keeps two concerns apart:

| Concern | What it is | How ACHİ TV gets it |
|---|---|---|
| **Sports data** | fixtures, kick-off times, teams/fighters, crests, live minute, scores, results | `SportsDataProvider` adapters + Admin → **Data feeds** (automatic import) |
| **Live video** | the broadcast itself | `StreamSource` adapters (HLS, Mux, Cloudflare Stream, official YouTube, licensed partner player) — only with a valid licence |

Data APIs **never** include video. Rights to show a live UCL, EPL, UFC or ATP match are sold by the rights
holder per territory; no public API gives them away. ACHİ TV therefore shows imported matches with live
scores, and plays video only when an admin attaches a licensed source.

Prices below were collected in December 2026 from the providers' public pages and may change — always
confirm on the official pricing page before buying.

## 1. Sports data — implemented adapters

| | TheSportsDB | football-data.org | API-SPORTS |
|---|---|---|---|
| Adapter id | `thesportsdb` | `football-data` | `api-sports` |
| Env var | `THESPORTSDB_API_KEY` | `FOOTBALL_DATA_API_KEY` | `API_SPORTS_KEY` |
| Sports | football, UFC, boxing, tennis (ATP/WTA), NBA, EuroLeague, F1, volleyball… | football only | football, basketball (NBA, EuroLeague), MMA (UFC) |
| Free tier | public key `123` (built in, no signup): 30 req/min, only next + previous event per league | free signup: 12 competitions incl. UCL, PL, La Liga, Bundesliga, Serie A, Ligue 1, World Cup, Euro; 10 req/min; scores delayed | free signup: 100 requests/day per sport API; some recent seasons restricted |
| Paid | from $9/month (Patreon): full seasons, 20 next/prev, v2 livescores, 100 req/min | paid plans (check official page): Europa League, more cups, live scores | Pro ≈ $19/month (7,500 req/day), higher plans available |
| Live minute | premium only | no (free) | yes |
| Logos | yes (team badges, league badges) | crests | yes |
| Attribution shown | "Sports data: TheSportsDB.com" | "Football data provided by the Football-Data.org API" | "Sports data: API-SPORTS" |
| Quota guard | min 5 min between syncs | min 2 min | min 15 min + 90 requests/day budget |

**Recommended setup (cheapest complete coverage)**

1. `FOOTBALL_DATA_API_KEY` (free) — Champions League, top-5 leagues, World Cup, Euro.
2. `API_SPORTS_KEY` (free to start) — live minute for football, NBA/EuroLeague, UFC. Upgrade to Pro if
   you follow many competitions live.
3. TheSportsDB premium ($9/month) — tennis (ATP/WTA, Grand Slams), F1, boxing, volleyball and full
   seasons for every sport. Without it the free key still shows the next/last event per league.

**Commercial-grade alternatives (not implemented — quote-based contracts):** Sportradar, Stats Perform
(Opta), Genius Sports, Sportmonks (football, from ~€39/month, self-serve — the easiest next adapter).
Add one by implementing `SportsDataProvider` in `src/server/providers/data/` and registering it in
`registry.ts`; the sync engine, admin UI, website and bot work unchanged.

### How syncing works
- Admin → **Data feeds** → *Follow a competition*: provider, preset (or the provider's competition id),
  optional season, sport, auto-publish.
- The worker (embedded in the web service on Render) runs `runDataSync` every minute and syncs each due
  feed: `syncIntervalMinutes` normally, `liveIntervalMinutes` while a match of that feed is live or about to
  start, never faster than the provider minimum. API-SPORTS stops at its daily budget.
- Fixtures are upserted by `(externalProvider, externalId)`; competitions, teams and athletes are created
  once and reused. Manual status overrides (`autoStatus = false`) and archived events are never touched.
- Status changes notify the event's followers (and team/competition followers). Whole-sport followers are
  only notified for imported events that have a stream, so score-only matches don't spam them.
- Every run is recorded (`DataSyncRun`: requests, created, updated, error); errors never contain API keys
  or URLs. `DATA_SYNC_ENABLED=false` pauses all imports.

## 2. Live video — implemented adapters

| Kind | Use for | What you need |
|---|---|---|
| `HLS_PUBLIC` | a licensed HLS playlist delivered openly | playlist URL + licence |
| `HLS_SIGNED` | CDN token auth (HMAC) | URL + signing secret |
| `HLS_PROXY` | upstream URL that must stay hidden | URL (served through `/api/stream/…`) |
| `MUX_SIGNED` | content you are licensed to distribute, delivered by Mux | Mux account, signed playback id, signing key id + private key |
| `CLOUDFLARE_SIGNED` | same, delivered by Cloudflare Stream | Stream subscription, video / live-input uid, signing key id + PEM |
| `YOUTUBE` | official free streams/highlights published by the rights holder (leagues, federations, clubs) | video, live or `channel/UC…/live` URL; embedding must be enabled |
| `EMBED` | the player of a distributor you have a contract with | player URL; host listed in `EMBED_ALLOWED_HOSTS` |

Every kind still requires a **licence record** (licensor, territories, validity) — without it the source is
never played. Signed URLs are created per viewer with a short expiry; secrets and private keys are stored
encrypted (AES-256-GCM) and never sent to the browser.

**Delivery pricing (usage-based):** Cloudflare Stream ≈ $5 per 1,000 minutes stored + $1 per 1,000
minutes delivered; Mux charges per minute encoded/stored/delivered with a free development tier. These
only deliver video you already have rights to — they do not supply sports content.

### Where licensed international sports video comes from
| Source | What they offer | Access |
|---|---|---|
| Rights holders / their agencies (UEFA, Premier League, LaLiga, UFC/TKO, ATP Media, WTA, FIBA/EuroLeague, F1) | territorial live rights | tender / direct negotiation per territory |
| Regional licensees (e.g. Setanta Sports, DAZN, beIN, Megogo) | sub-licensing or affiliate/partner players | B2B agreement — then use `EMBED` or HLS |
| IMG Arena, Sportradar (Live Channel/AV), Genius Sports | low-latency feeds of many competitions | B2B; mostly limited to licensed betting operators |
| Official YouTube channels (FIFA, UEFA, leagues, clubs, ATP/WTA, UFC) | free highlights, press conferences, some full lower-tier matches | free — `YOUTUBE` kind, honouring the channel's embedding settings |

## 3. GitHub / open-source evaluation

| Project | Decision |
|---|---|
| hls.js (Apache-2.0, actively maintained) | used in the player |
| @mux/mux-node (MIT) | not needed — Mux and Cloudflare JWTs are signed with Node's `crypto` (fewer dependencies, same RS256 tokens) |
| football-data / api-football community SDKs | not used — small, often unmaintained; the REST APIs are simple and wrapped in typed adapters |
| IPTV playlists (e.g. iptv-org) and "free sports stream" scrapers | **rejected** — no licence for sports rights; using them would expose the operator to takedowns and liability |
| DRM removal, restream or scraping tools | **rejected** |

## 4. What you (the operator) must obtain

| Item | Cost | Where to enter |
|---|---|---|
| football-data.org key | free | Render → Environment → `FOOTBALL_DATA_API_KEY` |
| API-SPORTS key | free / ≈ $19+/month | `API_SPORTS_KEY` |
| TheSportsDB premium key | $9/month (optional) | `THESPORTSDB_API_KEY` |
| Video delivery account (Mux or Cloudflare Stream) | usage-based (optional) | Admin → Streams (keys stored encrypted) |
| Broadcast licences per competition and territory | negotiated | Admin → Streams → licence |
| Partner player hosts | — | `EMBED_ALLOWED_HOSTS` |

Keys are server-only: never put them in `NEXT_PUBLIC_*` variables or commit them to the repository.
