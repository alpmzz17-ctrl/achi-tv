# Video streaming audit

Checked **2026-12-10 / 11** from the development machine. Every "tested" mark is based on a real check
made then. Rules followed throughout:

- No DRM, subscription, login or geo-restriction was bypassed.
- No pirate IPTV list or scraped broadcast was used.
- Nothing was bought or subscribed to.
- An HLS player is not a source, an IPTV list is not proof of a broadcast, and a live score is not
  live video.

## Status columns

| Column | Meaning |
|---|---|
| **Discovered** | The source and its official pages were found. |
| **Evaluated** | Coverage, rights and embedding terms were checked. |
| **Integrated** | ACHİ TV can use it (a stream kind / adapter exists, and admin can attach it to an event). |
| **API request tested** | A real request to its official API or embed endpoint succeeded. |
| **Real video playback tested** | Video actually played inside the ACHİ TV player (admin preview, site or Mini App). |
| **Waiting for access** | Something only the owner can provide is missing (a key, a licence, a contract). |

## Summary

| Source | Sports | Discovered | Evaluated | Integrated | API request tested | Real video playback tested | Waiting for access |
|---|---|---|---|---|---|---|---|
| FIBA (official YouTube) | Basketball | ✅ | ✅ free, embeddable | ✅ `YOUTUBE` | ✅ oEmbed | see "Playback tests" | `YOUTUBE_API_KEY` for automatic live check |
| Volleyball World (official YouTube) | Volleyball | ✅ | ✅ | ✅ channel list | ⚠️ channel page only | ❌ nothing live at check time | `YOUTUBE_API_KEY` |
| ONE Championship (official YouTube) | MMA / Muay Thai | ✅ | ✅ | ✅ channel list | ✅ (scheduled broadcast found) | ❌ not live at check time | `YOUTUBE_API_KEY` |
| PFL MMA (official YouTube) | MMA | ✅ | ✅ | ✅ channel list | ⚠️ channel page only | ❌ | `YOUTUBE_API_KEY` |
| Peak Fighting (official YouTube, 24/7) | MMA replays | ✅ | ✅ (its own events) | ✅ `YOUTUBE` | ✅ oEmbed | ✅ **admin preview played** | — |
| Matchroom Boxing (official YouTube) | Boxing | ✅ | ✅ (free fights / undercards only) | ✅ channel list | ⚠️ channel page only | ❌ | `YOUTUBE_API_KEY` |
| EA SPORTS FC (official YouTube / Twitch) | FC / eFootball esports | ✅ | ✅ | ✅ `YOUTUBE`, Twitch via `EMBED` | ⚠️ channel page only | ❌ not live at check time | `YOUTUBE_API_KEY` |
| eFootball (Konami) official channel | eFootball | ⚠️ `@eFootball_Official` returned 404 | — | — | — | — | the correct official channel URL |
| Owner's own licensed HLS / Mux / Cloudflare Stream | any | ✅ | ✅ | ✅ | — | ❌ no stream given | a licensed stream + keys |
| Football (top leagues), UFC numbered events, Tennis tours, F1 | — | ✅ | ❌ **no free legal live video** (rights sold to paid broadcasters, DRM) | — | — | — | a paid licence/contract |
| iptv-org and similar lists | — | ✅ | ❌ **rejected** (unverified, unlicensed links) | — | — | — | — |

**What this means:**

- Free, legal, embeddable live sport exists only where the rights holder streams it on its own
  official channel.
- The covered sports are:
  - basketball: FIBA youth and qualifier games;
  - volleyball: some Volleyball World matches;
  - MMA: ONE and PFL prelims or events, Peak Fighting;
  - boxing: Matchroom free fights;
  - esports: EA SPORTS FC.
- Top-league football, UFC numbered cards, ATP/WTA tennis and F1 have **no** free legal live video.
  They need a paid licence, and nothing was bought.

## How it works in the code

### Stream kinds

The stream kinds are in `src/server/streams/providers.ts`:

- **`YOUTUBE`**: an official video URL. It is rendered through YouTube's privacy-enhanced embedded
  player (`youtube-nocookie.com/embed/<id>`), unmodified. This follows the YouTube developer
  policies: no overlay, no ad blocking, no paywall.
- **`EMBED`**: one of two things:
  - a licensed distributor's player on an allow-listed host (`EMBED_ALLOWED_HOSTS`);
  - **new:** an official Twitch channel or VOD. It becomes Twitch's documented embedded player with
    `parent=<APP_URL host>&parent=web.telegram.org`, so it plays both on the site and inside Telegram.
    The CSP allows `player.twitch.tv`.
- **`HLS_PUBLIC` / `HLS_SIGNED` / `HLS_PROXY` / `MUX_SIGNED` / `CLOUDFLARE_SIGNED`**: the owner's own
  licensed streams.

### Licence gate

- A source plays only while it is enabled **and** has a valid `ContentLicense` record.

### Live verification (new)

The code is in `src/server/streams/youtube.ts` and `health.ts`.

**With `YOUTUBE_API_KEY`:**

- `videos.list` is called (1 quota unit for up to 50 sources).
- A YouTube source is `ONLINE` **only while the broadcast is actually live**, public and embeddable.
- Otherwise it is `OFFLINE`, with the reason: "Not live yet — scheduled …", "Broadcast has ended" or
  "Embedding disabled".
- One cached API call covers all YouTube sources in a health round.

**Without the key:**

- Only the oEmbed check runs: the video exists and embedding is allowed.
- The admin page then shows "live state not verified".

### Video states on events

The states are computed in `src/server/services/events.ts` and shown on the site, in the Mini App
and in the bot:

| State | Condition | UI |
|---|---|---|
| `AVAILABLE` | event is in play **and** a licensed, enabled source is ONLINE/DEGRADED | **Watch** button, player |
| `WAITING` | licensed source linked, but the event or the broadcast is not live yet | "Official video linked — not live yet", no Watch |
| `PENDING` | source linked, licence or credentials not active | "Video integration awaiting credentials" |
| `NONE` | no source | "Broadcast unavailable" |

- **Watch** is never shown without `AVAILABLE`. This applies to:
  - the website (hero, cards, event page);
  - the Mini App;
  - the bot (the card shows "Watch" or "Details", plus a line with the video state).
- The player fails over between sources in this order: verified sources first, then by priority.
  It also supports quality selection for HLS, fullscreen and retry.

### Official-channel discovery (new)

The code is in `src/server/streams/official-channels.ts`.

- Every 10 minutes, and only when `YOUTUBE_API_KEY` is set, the worker reads the uploads playlist of
  each official channel. That is 2 quota units per channel.
- It keeps only **live or scheduled, public, embeddable** broadcasts **of that channel itself**.
  Re-uploads by other channels are dropped.
- For each broadcast it creates a `YOUTUBE` source with a licence record that names the rights
  holder and the channel URL.
- It attaches the source to the matching existing event: same sport, start within ±3 h, and both
  team names in the broadcast title.
- If there is no match, it creates a published event from the broadcast title. The event is
  `SCHEDULED` / `LIVE` from the broadcast state and becomes `FINISHED` when YouTube reports the
  broadcast ended.
- Channels covered: FIBA, Volleyball World, ONE Championship, PFL MMA, Matchroom Boxing and
  EA SPORTS FC.
  - Each channel ID was taken from the canonical link of the organiser's own handle
    (`@FIBA`, `@volleyballworld`, `@ONEChampionship`, `@PFLMMA`, `@MatchroomBoxing`, `@EASPORTSFC`).
  - ONE Championship showed the verified badge. The others are the organisers' handles, with
    0.8–6.1 M subscribers.
  - The list is in code, so an admin can review it before enabling the key.

### Admin tools

- `/admin/streams/[id]` has a **Playback test** panel. It plays the source exactly as the public
  player receives it, from `/api/admin/streams/[id]/preview`, which needs `streams:write`.
- Other tools on that page:
  - health check;
  - licence records;
  - enable/disable;
  - priority and backup ordering, set per event.

## Playback tests

| Date (UTC) | Source | Where | Result |
|---|---|---|---|
| 2026-12-10 ~21:00 | Peak Fighting official 24/7 channel, video `5FOxrzVMBbA` | Admin → Stream source → Playback test (local) | ✅ **Video played** in the ACHİ TV embedded player: fight footage, "LIVE" badge, controls, YouTube branding intact |
| 2026-12-10 23:00 | FIBA, "Costa Rica v Honduras", FIBA U16 Women's AmeriCup 2027 Qualifiers, video `VC3F7eYV9v0` | Event page on the site + Mini App (local) | see the final report |

Peak Fighting is a 24/7 replay channel, not a live event. It was used only to prove the player path
and was **not** attached to any event as "live".

## What the owner must provide

1. **`YOUTUBE_API_KEY`** in Railway (web + worker).
   - A free Google Cloud project with "YouTube Data API v3" enabled; the default quota is 10,000
     units/day.
   - ACHİ TV uses roughly 2 units per channel every 10 minutes, about 1,750 units/day for
     6 channels, plus health checks.
   - Without the key, YouTube sources are only checked for embeddability, and automatic discovery is
     off.
2. For football, UFC, tennis, F1 or other premium rights: a **licence or contract** with a rights
   holder or distributor. They supply an HLS/Mux/Cloudflare stream or an embeddable player.
   - Enter it in Admin → Streams, with its licence record.
   - Keys go in Railway env only (`MUX_*`, `CLOUDFLARE_*`, `STREAM_SIGNING_SECRET`, `EMBED_ALLOWED_HOSTS`).
3. The correct official **eFootball (Konami)** channel URL, if eFootball events should be included.
