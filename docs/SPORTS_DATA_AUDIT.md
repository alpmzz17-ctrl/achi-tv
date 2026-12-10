# Sports data audit

Checked **2026-12-10 / 11**. Every "tested" mark is based on a real request made on those days. No
score, fixture, team or status is invented: if a provider does not give a value, ACHİ TV shows none.
Provider details (endpoints, limits, licences, links) are in `docs/SPORTS_SOURCES.md`.

## Status columns

| Column | Meaning |
|---|---|
| **Discovered** | The provider and its official docs were found. |
| **Evaluated** | Coverage, limits and licence were read. |
| **Integrated** | It has an adapter in `src/server/providers/data/*`, admin presets and a feed type. |
| **API request tested** | A real request returned real data, and it was synced into the database and shown on the site / Mini App. |
| **Real video playback tested** | Not applicable: data providers carry **no video** (see `VIDEO_STREAMING_AUDIT.md`). |
| **Waiting for access** | A key or paid plan only the owner can provide. |

## Summary

| Provider | Sports | Discovered | Evaluated | Integrated | API request tested | Live scores | Waiting for access |
|---|---|---|---|---|---|---|---|
| TheSportsDB (free key) | football, basketball, MMA, boxing, tennis, volleyball, motorsport | ✅ | ✅ | ✅ | ✅ (Europa League live scores matched the source, e.g. Celje–Olympiacos 1:1) | ⚠️ while in play, not guaranteed | $20/month plan **required for commercial use** (owner's decision) |
| **OpenLigaDB** (new) | German football: Bundesliga, 2. BL, 3. Liga, DFB-Pokal | ✅ | ✅ ODbL, no key | ✅ **new** | ✅ 27 Bundesliga matches synced; Elversberg 5:2 Stuttgart matched the source | ✅ community-entered goals and minute | — |
| Jolpica-F1 | Formula 1 | ✅ | ✅ CC BY-NC-SA | ✅ | ✅ 2026 calendar + winners | ❌ | permission for commercial use |
| football-data.org | 12 football competitions | ✅ | ✅ | ✅ | ⚠️ 403 without a key, as documented; the key is only in Railway | ❌ delayed on free | the key is set in Railway: add a feed after deploy |
| API-SPORTS | many | ✅ | ⚠️ pricing pages blocked automated access | ✅ | ❌ | — | `API_SPORTS_KEY` (paid plans) |
| OpenF1 | Formula 1 | ✅ | ✅ | ❌ | ✅ (sessions) | ❌ live is paid | — |
| balldontlie | NBA, NFL, EPL, ATP/WTA and more | ✅ | ✅ | ❌ | ⚠️ 401 without a key | ⚠️ | a key (trial asks for a card) |
| openfootball | football fixtures/results | ✅ | ✅ CC0 | ❌ | ✅ | ❌ | — |
| ESPN site API | — | ✅ | ❌ **rejected**: undocumented, no terms | — | — | — | — |

## Sports with live scores today

| Sport | Source | Quality |
|---|---|---|
| Football: Bundesliga, 2. BL, 3. Liga, DFB-Pokal | OpenLigaDB | live goals and minute, entered by the community, sync every 2 min while live |
| Football: Premier League, La Liga, Serie A, Ligue 1, UCL, UEL | TheSportsDB free | status and score while in play (5-min sync); not a guaranteed live feed |
| Basketball (EuroLeague, NBA), volleyball, MMA, boxing | TheSportsDB free | fixtures and results; in-play scores only when the provider fills them |
| Formula 1 | Jolpica | calendar and winners, no live timing |
| Tennis | TheSportsDB | limited (one next / one past event per tour on the free key) |

## Architecture

**Adapters**

- One adapter per provider, all behind one contract (`types.ts` → `NormalizedFixture`).
- The sync service, UI and bot never see provider JSON.

**Rate limits and caching**

- Requests to each provider are spaced (`http.ts`):
  - TheSportsDB: 2.2 s
  - football-data: 6.5 s
  - Jolpica: 0.4 s
  - OpenLigaDB: 0.5 s
- Each feed has a minimum interval and a faster live interval.
- Public pages read from the database through a short cache. They never call providers directly.

**Fallback**

- A provider error is logged on the feed run. The events already in the database stay as they are.
- Several providers can cover the same competition. The seed picks one per competition to avoid
  duplicates: OpenLigaDB for the Bundesliga and Jolpica for F1.

**Same event for data and video**

- Data and video attach to the same `Event` row.
- Official broadcasts are matched to synced fixtures by sport, start time (±3 h) and both team names
  (`official-channels.ts`).

**Status rules**

- A past match without an entered result stays "scheduled" instead of being guessed as finished.
- "Live" comes from the provider status, or from kick-off time within the sport's expected length.

## Tests

- `tests/unit/data-providers*.test.ts`
- `tests/unit/data-sync.test.ts`
- `tests/unit/openligadb.test.ts`, which checks:
  - the final score;
  - live goals;
  - no invented score;
  - three matchdays loaded and de-duplicated.

## What the owner must provide

- **Commercial use:** TheSportsDB "Small Business" ($20/month) is required by its terms. Jolpica data
  needs the maintainers' permission. OpenLigaDB (ODbL) only needs attribution, which ACHİ TV shows.
- For guaranteed live scores across all sports, a paid live feed is needed (TheSportsDB premium,
  API-SPORTS or football-data paid). Nothing was bought.
