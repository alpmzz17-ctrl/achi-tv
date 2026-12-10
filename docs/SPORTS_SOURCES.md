# Sports data and video sources

> **Updated 2026-12-11:** the current status is in [`SPORTS_DATA_AUDIT.md`](SPORTS_DATA_AUDIT.md)
> (OpenLigaDB added), [`VIDEO_STREAMING_AUDIT.md`](VIDEO_STREAMING_AUDIT.md) (official channels, live
> verification, playback tests), [`LIVE_CHANNELS_AUDIT.md`](LIVE_CHANNELS_AUDIT.md) (PANDA TV, IPTV
> projects, 24/7 channels) and [`SPORTS_ASSETS_AUDIT.md`](SPORTS_ASSETS_AUDIT.md). This file keeps
> the per-provider details (endpoints, limits, licences) from the first check.

Checked on **2026-12-10**. Every "tested" mark below comes from a real request made that day from
the development machine. Facts about limits and licences come from each provider's own pages
(links given). Nothing is marked done without a check.

**Status columns**

| Column | Meaning |
|---|---|
| **Found** | The provider and its official docs were located and read. |
| **Integrated** | ACHİ TV has an adapter (`src/server/providers/data/*`) and an admin feed preset. |
| **API tested** | A real request returned real data (HTTP 200 with events). |
| **Visible** | Data from this provider was synced into the local database and seen on the site / Mini App. |
| **Video tested** | A real authorized broadcast played in the ACHİ TV player. |

## Summary

| Provider | Found | Integrated | API tested | Visible | Live scores (free) | Video |
|---|---|---|---|---|---|---|
| TheSportsDB | ✅ | ✅ | ✅ | ✅ | ⚠️ status + score while it runs (not guaranteed; official livescores are premium) | ❌ none |
| football-data.org | ✅ | ✅ (existing) | ⚠️ key required — returns 403 without one; the key exists only in Railway and was not used here | ❌ not yet | ❌ delayed on free plan | ❌ none |
| API-SPORTS | ⚠️ pricing page refused (403) | ✅ (existing) | ❌ no key | ❌ | — | ❌ none |
| Jolpica-F1 | ✅ | ✅ **new** | ✅ | ✅ (synced) | ❌ no live timing | ❌ none |
| OpenF1 | ✅ | ❌ | ✅ | ❌ | ❌ live is paid | ❌ none |
| balldontlie | ✅ | ❌ | ⚠️ 401 without key | ❌ | ⚠️ games endpoint "realtime", 5 req/min | ❌ none |
| openfootball / football.json | ✅ | ❌ | ✅ | ❌ | ❌ fixtures/results only | ❌ none |
| ESPN site API | ✅ | ❌ **rejected** | ✅ (HTTP 200) | ❌ | — | — |
| YouTube embedded player | ✅ | ✅ (stream kind `YOUTUBE`) | — | — | — | ❌ no authorized sports live stream attached yet |
| iptv-org | ✅ | ❌ **rejected** | — | — | — | — |

**Bottom line**

- **Schedules, statuses, scores, crests:** TheSportsDB is live on ACHİ TV. Jolpica-F1 covers Formula 1.
  football-data.org starts working as soon as the `FOOTBALL_DATA_API_KEY` already set in Railway
  is used by an admin feed.
- **Video:** no free, open API provides authorized live sports broadcasts. The legal routes are
  (a) official rights-holder streams on YouTube with embedding enabled, attached per event, and
  (b) the owner's own licensed streams (HLS / Mux / Cloudflare). **Watch** appears only when such a
  licensed source is attached (`hasStream`). No real broadcast has been attached or played yet.

---

## 1. TheSportsDB — integrated

- GitHub: no official repository (closed, community-run service).
- Docs: https://www.thesportsdb.com/documentation
- Pricing: https://www.thesportsdb.com/pricing
- Terms: https://www.thesportsdb.com/docs_terms_of_use.php (updated 04/12/2026)
- Endpoints used (free key `123`, in the URL):
  - `https://www.thesportsdb.com/api/v1/json/123/eventsnextleague.php?id=4328`
  - `https://www.thesportsdb.com/api/v1/json/123/eventspastleague.php?id=4328`
  - `https://www.thesportsdb.com/api/v1/json/123/eventsround.php?id=4328&r=16&s=2025-2026` (**new**: whole round)
  - premium only: `https://www.thesportsdb.com/api/v2/json/livescore/{leagueId}` (header `X-API-KEY`)
- Sports: football, basketball, MMA/UFC, boxing, tennis, motorsport, volleyball and more.
- Free limits: 30 requests/minute (HTTP 429 above that). Next/past lists return only **1 event** per
  league. ACHİ TV now also loads the full upcoming and last round, so leagues show the whole
  matchday. Cups, fight cards and tours still get only one next and one previous event.
- Paid: $9/month (personal, non-commercial; 2-minute livescores, 100 req/min) or $20/month
  "Small Business", which is **required for commercial apps**.
- Licence and attribution: attribution "not required but appreciated". The terms say the free key is for
  "developing and testing", and that commercial use (ads, subscriptions, sponsorship) needs the
  Small Business plan. Logos are third-party trademarks (see `docs/ASSETS_AUDIT.md`).
- Live: the free events carry `strStatus` / scores while a match runs. Tested: Celje vs Olympiacos
  came back as `2H`, 1–1 at 19:04 UTC. Updates follow the sync interval (5 min while live). This is
  not a guaranteed livescore feed.
- Tested on 2026-12-10:
  - Premier League sync: 20 fixtures (2 rounds), 4 requests.
  - La Liga sync: 12 fixtures.
  - Europa League sync: 18 fixtures, 7 of them live with scores.
  - All of them are visible on the home page, `/live` and the Mini App, with crests and real scores.
- Video: none.

## 2. football-data.org — integrated, needs the key

- GitHub: no official repository.
- Docs: https://docs.football-data.org/general/v4/index.html
- Policies: https://docs.football-data.org/general/v4/policies.html
- Coverage: https://www.football-data.org/coverage
- Pricing: https://www.football-data.org/pricing
- Endpoint: `https://api.football-data.org/v4/competitions/PL/matches?dateFrom=…&dateTo=…`, with
  header `X-Auth-Token`.
- Free competitions (12): Champions League, Premier League, Championship, Bundesliga, La Liga,
  Serie A, Ligue 1, Eredivisie, Primeira Liga, Brasileirão Série A, World Cup, European
  Championship.
- Free limits: 10 requests/minute. Scores and schedules are **delayed**. Live scores cost €12/month.
- Licence and attribution: no attribution or commercial clause is published. Ask the provider
  before commercial use.
- Tested: without a key the API returns **403**, as documented. The key is stored only in Railway
  (`FOOTBALL_DATA_API_KEY`) and was not read or used locally. After deployment, add a feed in
  Admin → Data providers to switch it on.

## 3. API-SPORTS — integrated earlier, not tested

- Docs: https://api-sports.io/documentation
- Pricing pages https://api-sports.io/pricing and https://www.api-football.com/pricing refused
  automated access (403), so their free limits could not be confirmed.
- A key is required (`API_SPORTS_KEY`). None is configured.

## 4. Jolpica-F1 (Ergast successor) — integrated (new)

- GitHub: https://github.com/jolpica/jolpica-f1
- Docs: https://github.com/jolpica/jolpica-f1/blob/main/docs/README.md
- Rate limits: https://github.com/jolpica/jolpica-f1/blob/main/docs/rate_limits.md
- Terms: https://github.com/jolpica/jolpica-f1/blob/main/TERMS.md
- Endpoints:
  - `https://api.jolpi.ca/ergast/f1/current/races.json`
  - `https://api.jolpi.ca/ergast/f1/current/results/1.json` (winners)
- Sports: Formula 1 (calendar, results, standings).
- Limits: no key. 4 requests/second burst, 500/hour. A custom User-Agent is required (ACHİ TV sends one).
- Licence: code Apache-2.0. **Data CC BY-NC-SA 4.0 (non-commercial)**; commercial use needs
  permission from the maintainers (admin@jolpi.ca).
- Live: no live timing. A race becomes "finished" after its expected length or once a result exists.
- Tested: the 2026 calendar returned 23 races. A local feed synced 2 races in its window,
  with the winner shown on finished races.
- Adapter: `src/server/providers/data/jolpica.ts` (tests in `tests/unit/data-providers-rounds.test.ts`).

## 5. OpenF1 — found, not integrated

- GitHub: https://github.com/br-g/openf1
- Site and docs: https://openf1.org
- Endpoint tested: `https://api.openf1.org/v1/sessions?year=2026` (HTTP 200)
- Free tier: historical data since 2023, 3 req/s, 30 req/min, no key.
- **Live data is paid** ("Sponsor", €9.90/month).
- Licence: CC BY-NC-SA 4.0. Intended for non-commercial use.
- Not integrated: Jolpica already covers the calendar, and the free tier has no live data.

## 6. balldontlie — found, not integrated

- Site: https://www.balldontlie.io
- Docs: https://docs.balldontlie.io
- Endpoint: `https://api.balldontlie.io/v1/games`, with header `Authorization: <key>`.
- Tested: **401** without a key.
- Free tier: 5 requests/minute. Teams, players and games are free; the docs say game data is
  "realtime for in-progress games". Box scores are on paid tiers.
- Sports: NBA, WNBA, NFL, MLB, NHL, EPL, La Liga, Serie A, Bundesliga, Ligue 1, UCL, MLS,
  ATP/WTA, F1, MMA and more.
- Pricing is per league ($9.99–$39.99/month); all leagues cost $299.99/month.
- Not integrated: a key from the owner is needed. Signing up asks for a payment method for the trial.

## 7. openfootball / football.json — found, not integrated

- GitHub: https://github.com/openfootball/football.json
- Endpoint tested: `https://raw.githubusercontent.com/openfootball/football.json/master/2025-26/en.1.json` (HTTP 200, 108 KB)
- Data: fixtures and final scores for top European leagues, updated once a day.
- Licence: **CC0** (public domain), no key.
- No live scores and no crests. Not integrated, because TheSportsDB covers the same leagues with
  statuses and crests. It remains a fallback if a paid plan is not chosen.

## 8. ESPN site API — rejected

- `https://site.api.espn.com/apis/site/v2/sports/soccer/eng.1/scoreboard` answered with HTTP 200.
- It is undocumented and unofficial, with no public terms for third-party use. Not used.

---

## Video

### YouTube embedded player — supported, no broadcast attached yet

- Player docs: https://developers.google.com/youtube/player_parameters
  - The documented form is `https://www.youtube.com/embed/VIDEO_ID`.
  - A "channel's current live stream" embed is **not** documented there.
- Developer policies: https://developers.google.com/youtube/terms/developer-policies
  - Do not modify, block or overlay the player or its ads.
  - Do not charge users to watch embedded videos.
- Finding a channel's live video: https://developers.google.com/youtube/v3/docs/search/list,
  with `channelId`, `eventType=live`, `type=video` and `videoEmbeddable=true`. This needs a Google API key.
- How it works in ACHİ TV:
  1. In Admin → Streams, add a source of kind `YOUTUBE` with the official video URL.
  2. Record the licence or permission (the rights holder's own channel with embedding enabled).
  3. Attach the source to the event.
  4. Only then does `hasStream` become true and **Watch** appear on the site, in the Mini App and in the bot.
- Video tested: **No.** No official free live sports broadcast was identified and attached for a
  current event. This needs an editor to pick a real official stream per event.

### Owner's licensed streams — supported

- Stream kinds: HLS (public/signed/proxied), Mux signed and Cloudflare Stream signed, all in
  `src/server/streams/providers.ts`.
- Use them for broadcasts ACHİ TV holds rights to. Not tested with a real sports broadcast; no
  licensed stream URL has been provided.

### Checked and not used

- **iptv-org** (https://github.com/iptv-org/iptv) is a user-submitted directory of stream links.
  Its README says it has "no control" over the links, and it states nothing about whether streams
  are licensed. It is a directory, not a broadcast source. **Not used.**
- **FIFA+** (https://www.fifa.com/fifaplus) — the page returned no readable content, so no public embed or API could be confirmed.
- **Red Bull TV** (https://www.redbull.com/int-en/tv) redirects to redbull.tv. No third-party embed or API could be confirmed.
- HLS players and IPTV lists are not broadcast sources and are never used as such.

## What changed in the code (2026-12-10)

- TheSportsDB on the free key now loads the full upcoming and last round per league, instead of 1
  + 1 events.
- Per-provider request pacing (`http.ts`): TheSportsDB 2.2 s, football-data 6.5 s, Jolpica 0.4 s.
  This stays inside the free rate limits.
- New Jolpica-F1 provider and admin preset.
- **Watch** now appears only for in-play events with a licensed stream:
  - the home hero, which previously showed it for any live event;
  - the bot card, which now says "Details" when there is no stream;
  - cards and the Mini App, which already checked this.
- The home hero now shows the live score on phones.
