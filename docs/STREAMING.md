# Streaming: players, sources and licensing

A video **player** and a video **broadcast** are separate things. An open-source player plays a stream; it
never grants the right to show one. ACHİ TV plays only sources that an administrator registered with a
valid licence record (`ContentLicense`); events without one show live data only, or say plainly that the
broadcast is unavailable.

## 1. Open-source players evaluated (GitHub, December 2026)

| Project | Licence | Activity | HLS | DASH / DRM | Fit for ACHİ TV |
|---|---|---|---|---|---|
| [video-dev/hls.js](https://github.com/video-dev/hls.js) | Apache-2.0 | ~17k★, pushed daily | yes (MSE, LL-HLS, ABR levels) | no | **Used.** Small, the HLS engine that most UI players wrap; gives direct access to errors, levels and recovery. |
| [videojs/video.js](https://github.com/videojs/video.js) | Apache-2.0 | ~40k★, active (v10, HTML + React) | yes (built-in VHS) | via plugins | Good full UI framework; not needed while our own React controls cover the requirements. Candidate if the UI grows (chapters, ads, analytics plugins). |
| [shaka-project/shaka-player](https://github.com/shaka-project/shaka-player) | Apache-2.0 | ~8.3k★, active | yes | **DASH + Widevine/PlayReady/FairPlay (EME)** | **Planned adapter** for licensed providers that deliver DRM-protected DASH/HLS. Needs the provider's licence-server URL and tokens. |
| [muxinc/media-chrome](https://github.com/muxinc/media-chrome) | MIT | ~2.8k★, active | through `hls-video` element | through media elements | Web-component controls; an option for a themeable control bar. |
| [vidstack/player](https://github.com/vidstack/player) | MIT | deprecated in favour of Video.js 10 (security fixes until Jan 2028) | yes | partial | **Not adopted:** deprecated for new work. |
| [clappr/clappr](https://github.com/clappr/clappr) | BSD-3-Clause | ~7.5k★ | yes (hls.js) | plugin | Works, smaller ecosystem than Video.js. |
| [bytedance/xgplayer](https://github.com/bytedance/xgplayer) | MIT | ~9.3k★, active | yes | plugin | Capable; docs mostly in Chinese. |
| [mediaelement/mediaelement](https://github.com/mediaelement/mediaelement) | MIT | ~8.3k★ | via hls.js | via dash.js | Legacy-style API; no advantage here. |

None of these projects contains or links to broadcasts. Any GitHub project was judged on what it does
and on its licence, not on where it is hosted. Projects whose purpose is collecting third-party stream
URLs (IPTV lists, "free sports" scrapers, DRM removal) were excluded because the content they point to is not
licensed for redistribution.

## 2. What the ACHİ TV player does (`src/components/player/hls-player.tsx`)

- HLS through hls.js wherever Media Source Extensions work (desktop, Android, macOS Safari); native HLS
  on iOS/iPadOS or where hls.js cannot run; low-latency mode.
- Several authorized sources per event in priority order: **primary** and **backup** labels, health badge
  from the server-side checker.
- Automatic error detection: hls.js fatal errors, native `<video>` errors, and a **stall watchdog** (no
  frames for 30 s while connecting or buffering).
- Recovery: media errors recovered in place (2×), then the **same source is retried with backoff**
  (1.5 s, 3 s), then the failure is reported (`POST /api/events/:id/playback-error`) and the player
  **fails over** to the next untried source.
- Source availability before playback: the server refuses disabled or unlicensed sources, applies
  territory and sign-in rules, and signs short-lived URLs; the health checker probes each source on a
  schedule (`STREAM_HEALTH_INTERVAL_SECONDS`).
- Fullscreen (including iOS `webkitEnterFullscreen`), mobile inline playback, muted-autoplay fallback.
- **Quality selection** from the HLS renditions (Auto = adaptive bitrate), shown when the stream has more
  than one rendition (native HLS on iOS chooses quality itself).
- Loading, error, unavailable and sign-in states, each with a retry or sign-in action.
- Official YouTube and licensed partner players (`YOUTUBE`, `EMBED`) open in their own embedded player.

## 3. Per-event availability shown to viewers

Every event card and page carries two honest flags (`EventCardDTO.video`, `EventCardDTO.liveData`):

| State | Meaning | UI |
|---|---|---|
| Live data available | scores and status come from a connected data provider | "Live data: Available" + provider credit |
| `AVAILABLE` | an enabled source with a valid licence is linked | player, **Watch** button |
| `PENDING` | a source is linked but disabled or its licence/credentials are not active yet | "Video integration awaiting credentials" |
| `NONE` | no authorized source | "Broadcast unavailable" (or "Live score" when data is connected) |

There is no **Watch**/LIVE player button unless the state is `AVAILABLE`.

## 4. Source adapters (`src/server/streams/providers.ts`)

| Kind | Status | What the rights holder or provider must supply |
|---|---|---|
| `YOUTUBE` | **ready, free** | the official rights holder's YouTube video, live URL or `/channel/UC…` (current live); embedding must be allowed by the uploader |
| `HLS_PUBLIC` | ready | an HLS URL the licence allows to be played directly |
| `HLS_SIGNED` | ready, awaiting credentials | CDN token-auth secret + parameter names (Akamai/CloudFront/Bunny-style HMAC) |
| `HLS_PROXY` | ready | upstream URL that must stay hidden; segments proxied with signed tokens |
| `MUX_SIGNED` | ready, awaiting credentials | Mux playback ID, signing key ID and private key |
| `CLOUDFLARE_SIGNED` | ready, awaiting credentials | Cloudflare Stream video/live ID, signing key ID and private key (PEM) |
| `EMBED` | ready, awaiting credentials | partner player URL; its host added to `EMBED_ALLOWED_HOSTS` |
| DRM (Shaka Player) | **not implemented** | provider's DRM licence-server URL, token scheme and contract |

Credentials are entered in Admin → Streams, stored AES-256-GCM encrypted and never sent to the browser.

## 5. Free, authorized broadcasts

Free and legal options are limited to rights holders who publish themselves:

- **Official YouTube channels** of leagues, federations and clubs that stream matches publicly (often lower
  divisions, youth, women's competitions, qualifiers and minor sports). Add the channel or live URL as a
  `YOUTUBE` source and record the rights holder in the licence (`licensor`, `reference` = channel URL,
  `territories` as published). Check each event: availability is often geo-restricted, and YouTube's
  player enforces it.
- **Partner embeds** offered by a rights holder for redistribution (written permission, `EMBED`).

No channel IDs or stream URLs are bundled with the code: each must be verified as official by an
administrator before publishing.

## 6. Commercial rights (awaiting a licence)

Premium competitions (UEFA, top-5 leagues, UFC, NBA, F1…) are sold per territory to broadcasters and
OTT platforms. They have no public streaming API. Integration needs a **distribution agreement** with the
rights holder or a sub-licensing broadcaster. The agreement then supplies one of the adapter credentials
above: Mux/Cloudflare keys, a CDN token secret, a partner embed, or a DRM licence server. Live **data**
(scores, fixtures) is a separate, cheaper licence; see [PROVIDERS.md](PROVIDERS.md).
