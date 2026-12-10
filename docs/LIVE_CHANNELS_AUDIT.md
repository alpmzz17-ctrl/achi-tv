# Live channels audit — ACHİ TV

Audit date: 2026-12-10 / 2026-12-11. Scope: the PANDA TV request, four GitHub IPTV projects,
iptv-org, free-to-air sports broadcasters, and the official 24/7 channels that ACHİ TV now shows.

## Rule applied

A stream is published only when **the rights holder itself offers it for embedding** (its own
YouTube/Twitch live stream, played in the platform's own player) **or ACHİ TV holds a written
licence** for it. The following were *not* treated as permission:

- appearing in an M3U playlist or IPTV directory;
- being free to watch on the broadcaster's own website or app;
- a paid consumer subscription (it licenses personal viewing, not redistribution).

No subscription, login, DRM, geo-restriction or token was bypassed. No private stream URL was
extracted from any app. Nothing was purchased.

## Verdict summary

| Provider / project | Sports video? | Authorized for ACHİ TV? | Integrated |
|---|---|---|---|
| PANDA TV (app.pandatv.info) | Claims UFC, ONE, sports TV channels | **No** — no API, partner programme, terms or company identity | No |
| MatteO-Matic/pandatvAPI | No (different, defunct service) | No | No |
| Naghiyev1/open-sports-tv | Links to iptv-org + official sites | No (not a rights source) | No |
| nexonic-technologies/nexonic-iptv | Yes, 152 sports entries | No (free-to-view ≠ redistribution) | No |
| SoCloseSociety/neowatch | Aggregates iptv-org | No | No |
| iptv-org/iptv | Yes, user-submitted | No | No |
| Free-to-air broadcasters (TRT Spor, Teledeporte, Rai Sport, Red Bull TV…) | Yes | No public redistribution licence | No |
| **10 official rights-holder YouTube 24/7 channels** | Yes | **Yes — official embed** | **Yes** |

## 1. PANDA TV

| Field | Finding |
|---|---|
| Official website | https://app.pandatv.info/ — a download page only |
| GitHub repo | None from the service. `MatteO-Matic/pandatvAPI` is unrelated (see §2) |
| Developer docs | None. `/api`, `/developer`, `/partner`, `/terms`, `/privacy` all return the same single-page app |
| Actual sports coverage | Self-described "Sports Live, TV Channels, UFC, ONE & Highlights"; Myanmar-language Android APK, Android TV code and a Windows EXE |
| Free / paid | Paid: 3,000 Ks per month, 9,000 for 3 months, 18,000 for 6 months, 36,000 per year, 2 devices; sold through Telegram, paid by KPay / Wave |
| Trial | None advertised |
| Integration method | None. No API, no HLS for partners, no reseller or partner programme |
| Redistribution permission | None. No company name, licence or terms. UFC/ONE pay-per-view content at that price does not match any known licensed distributor |
| Playback test | Not performed by design: testing would mean extracting stream URLs or tokens from its app, which the brief forbids |
| Credentials still required | Not applicable — not a lawful source |

**Decision: rejected.** A subscription would not grant redistribution rights, so no account is needed.

## 2. MatteO-Matic/pandatvAPI

| Field | Finding |
|---|---|
| Repo | https://github.com/MatteO-Matic/pandatvAPI — MIT licence, 21 stars, last push 2017-06-13 |
| What it is | An unofficial, reverse-engineered client for **panda.tv**, the Chinese game-streaming site that shut down in 2019 |
| Same service as PANDA TV? | **No.** `api.m.panda.tv` no longer resolves; `www.panda.tv` returns 403 |
| Sports video | None |
| Decision | Not usable and not authorized |

## 3. GitHub IPTV projects and iptv-org

| Project | Licence / data | Sports content | Finding |
|---|---|---|---|
| Naghiyev1/open-sports-tv | No licence, 0 stars | Static player that loads the iptv-org sports playlist plus links to Red Bull TV, Olympics, FIFA+, UEFA.tv, FIBA, World Athletics, SLS, WSL | Not a rights source. Its official links point to sites ACHİ TV may link to, not rebroadcast |
| nexonic-technologies/nexonic-iptv | MIT code, CC0 data | `sports.m3u`, 152 entries: NBA TV, NFL Network, beIN, Eurosport, Tennis Channel, Golf Channel, Red Bull TV, Teledeporte, Rai Sport, TRT Spor and others | Says it lists streams that are "officially free" and checks them three times a day. Free to view on the broadcaster's own platform is still not a licence for ACHİ TV to relay them, and many entries are regional |
| SoCloseSociety/neowatch | MIT | About 12,000 channels aggregated from iptv-org; hosts nothing | Not a rights source |
| iptv-org/iptv | Unlicence; user-submitted links | Large sports section | Directory with no rights guarantee. Its own README says it does not store or own the streams |

**Decision: none integrated.** These lists were used only to find broadcaster names, which were then
checked for an official, embeddable source.

## 4. Free-to-air and federation channels

| Broadcaster | How it is offered | Why not integrated |
|---|---|---|
| TRT Spor, RTVE Teledeporte, Rai Sport | Public broadcasters' own sites and apps; usually limited to their own country | No public redistribution licence; re-streaming their HLS would bypass their player and geo-rules |
| Red Bull TV, Olympics, FIFA+, UEFA.tv, World Athletics | Their own platforms | Distribution partnerships only, by contract |
| FIBA, Volleyball World, EA SPORTS FC, ONE, PFL, Matchroom | Official YouTube channels, mostly event-based | Already covered: the worker finds each official live broadcast (`official-channels.ts`), see `VIDEO_STREAMING_AUDIT.md` |

## 5. Integrated: official 24/7 channels (rights holder's own live stream)

Each channel is the rights holder's own YouTube channel streaming its own content around the clock.
It is played in YouTube's embedded player (`youtube-nocookie.com`, `playsinline=1`), so YouTube
handles ads, geo-rules and the owner's embed setting. ACHİ TV never rehosts the video.

All 10 passed on 2026-12-10/11: oEmbed 200, `playabilityStatus OK`, `isLiveNow true`,
`playableInEmbed true`, and real playback in the ACHİ TV player (moving video seen).

| Channel | Sport category | Country / lang | YouTube channel | Playback result |
|---|---|---|---|---|
| Peak Fighting 24/7 | UFC / MMA | US / en | UCns44B3GkzcG9k0objeyN_w | ✅ fight footage |
| Bellator MMA 24/7 | UFC / MMA | US / en | UCnkMTsKYqhHm6l6GQzg4szg | ✅ fight footage; also on Android emulation in the Mini App |
| talkSPORT 24/7 | Football | GB / en | UCWw6scNyopJ0yjMu1SyOEyw | ✅ live studio (talk radio, not match footage) |
| A Spor | Football | TR / tr | UCJElRTCNEmLemgirqvsW63Q | ✅ live studio programme |
| Locked On NBA 24/7 | Basketball | US / en | UCZkd1SsoIdSY-8FEvvwRyEw | ✅ live studio |
| FloRacing 24/7 | Other sports | US / en | UCsBpaO5MA7_eXMabkdzT8ZA | ✅ dirt-track racing |
| FloHockey 24/7 | Other sports | US / en | UCoDZ1gwkbsZ9KGD2VdzG6DA | ✅ live (a break slate was on air during the test) |
| FUEL TV Moto | Other sports | INT / en | UCnRtdFyCau444ZFg9jlLgLA | ✅ action-sports programme |
| SQUASHTV 24/7 | Other sports | INT / en | UCklie6BM0fhFvzWYqQVoCTA | ✅ PSA match footage |
| Setka Cup Live | Other sports (table tennis) | INT / en | UCrWV4O66m_Xs_ZPovvPYiQg | ✅ live table-tennis match |

For each channel: official site = its YouTube channel URL; developer docs = YouTube IFrame Player and
Data API; free (ad-supported); no trial needed; integration = official embed; redistribution =
embedding is allowed by the owner's YouTube setting; credentials required = none (optional
`YOUTUBE_API_KEY`, see below).

Logos are each channel's own YouTube avatar, recorded with its source in `logoSource`.

### Rejected while searching for 24/7 channels

Your Boxing Guide, Boxing Noise, Boxing Mates, HoopFlix, KickFlix, Grip On Games — compilation or
re-upload channels that do not own the footage. MMA Futures — owner unclear. Not added.

There is no official 24/7 channel for tennis, volleyball or eFootball. Those sports get live video
only during events, through the official event channels in §4.

### 5a. ZO'R TV and Setanta Sports (checked 2026-12-11)

| Broadcaster | Public API | Official live stream we may embed | Decision |
|---|---|---|---|
| ZO'R TV (zortv.uz) | None. The site has no live page or developer API. | Official YouTube channel @ZORTVUZ (UCisKdSbTsPt16yGuN4iNgrA, linked from zortv.uz). Not live now; its last live streams ended about a year ago. | **Followed.** Seeded as `zor-tv`. Shown as OFFLINE with no player and kept out of the bot until the worker, with `YOUTUBE_API_KEY` set, finds a live, embeddable broadcast on that channel. The rest of ZO'R TV's linear signal, including the World Cup and other rights it bought, is only on its own TV and app and is **not** rebroadcast here. |
| Setanta Sports Eurasia | None. setantasports.com and the app are subscription services. | None. @SetantaSports is Setanta Sports Ukraine: highlights only, no live matches. Its free 2026 World Cup streaming for Uzbekistan runs only on Setanta's own platform. | **Not added.** Showing Setanta matches needs a distribution agreement with Setanta, which then supplies an HLS/Mux URL that the admin enters as a licensed source. |

## 6. Test matrix

| Check | Result |
|---|---|
| Genuine source | Channel IDs checked against each rights holder's official handle |
| Playback | All 10 played with real video on desktop (Chromium, in-app browser) |
| Mobile | Android emulation (375×812, Android Chrome user agent): Mini App list, nav and playback OK |
| iPhone | **Not tested on a real device.** The embed uses `playsinline=1`, the documented setting for inline playback on iOS |
| Autoplay | Sometimes the browser blocks unmuted autoplay; one tap in the YouTube player starts it |
| HLS compatibility | Not applicable: these are YouTube embeds, not raw HLS. Raw HLS sources keep using hls.js / native HLS |
| Connection recovery | YouTube's player reconnects by itself. If a channel's live video ends, the worker marks it OFFLINE; with `YOUTUBE_API_KEY` set it finds the channel's new live video and switches to it |
| Offline handling | Tested: OFFLINE source → playback API 409, page shows an offline panel with no play button, channel sorted last, bot does not offer it |
| Logo and category | Checked visually on `/channels` and `/tg/channels` |
| Admin rules | Tested via the admin API: PENDING channel forced unpublished and 404 publicly; one source cannot serve two channels (409); bad slug 422 |

## 7. Where it shows up

- Website: `/channels`, `/channels/<slug>` (header and footer link "TV channels").
- Telegram Mini App: `/tg/channels`, `/tg/channels/<slug>` (new "TV" tab).
- Telegram bot: `/channels` command and a "TV channels" menu button; each live channel opens in the Mini App.
- Admin: `/admin/channels` — create, edit, publish/hide, delete, health check; no code change needed.
- Worker: every cycle re-checks the sources and updates `lastVerifiedAt`.

## 8. What the owner still needs to provide

1. **`YOUTUBE_API_KEY`** in Railway (server only). Without it, health means "embeddable", not "live
   right now", and channels cannot follow a new live video automatically.
2. **Licences for premium sports** (Premier League, UFC PPV, tennis tours and others). These need
   contracts with the rights holders or a licensed distributor. Add each one under
   *Stream sources → License*, then create a channel with rights *Licensed*.
3. **Railway access to the GitHub repository** — Railway's GitHub app cannot read the repo yet.
4. No PANDA TV account is needed: no subscription would make it a lawful source.
