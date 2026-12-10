# Logos and sports imagery — audit

Audit date: 10 December 2026. Scope: website, Telegram Mini App, Telegram bot, admin panel, event
pages, search, sport pages. Bundled files are listed with their licences in [`../ASSETS.md`](../ASSETS.md).

## How images work now

**One rule for every surface.** `resolveEntityImage()` in `src/server/assets/registry.ts` picks the
image for a club, competition or athlete. The event cards, event page, home hero, search results,
Mini App and admin all use it, so an entity always shows the same image.

The priority is:

1. An image stored by ACHİ TV. This is either an admin upload or a verified Wikimedia import.
2. The official mark the sports-data provider delivers for that provider id.
3. A neutral placeholder.

**One placeholder.** `<EntityImage>` (`src/components/entity-image.tsx`) draws every crest, logo and
photo:

- Crests and logos are never cropped. Athlete photos fill the circle.
- If an image is missing, or fails to load (provider CDN down, file removed), it shows the same
  initials placeholder everywhere. A one-word name shows its first three letters ("OLY").
- It never shows a broken-image icon or an empty circle.

Before this audit, each page drew its own fallback (2 letters, 3 letters, short name). Search also
ignored provider crests, so a club could have a crest on its match card and none in search.

**Central registry.** The `AssetRecord` table has one row per sport, competition, team and athlete.
Each row records:

- the entity and its provider + provider id
- the URL and local path
- source, author, licence and licence URL
- the detected rights and the admin's rights decision, with a permission reference
- whether the image actually loads (HTTP status and check time)

Uploaded and imported files carry their provenance on `MediaAsset`.

**Where to manage it.** Admin → **Logos and images** (`/admin/assets`) shows the registry with filters:

- **Re-check all** rebuilds the registry and loads every image.
- **Rights** records a licence or permission reference, or blocks an image. A blocked image is
  removed from the entity everywhere, and data imports cannot bring it back. Lifting the block
  restores it.
- **Find licensed image** searches Wikidata/Commons and lists only freely licensed files, with
  licence, author and description. An admin must confirm the right person or club. The
  `matchesSport` check flags namesakes; a live test for "Max Verstappen" also returned a Dutch
  puppeteer. The confirmed file is then copied into ACHİ TV storage with its author and licence.

Other places:

- The worker re-runs the audit daily.
- `npm run assets:audit` does the same from the command line. Add `--json` for a report file.
- `/credits` (linked in the footer) credits every open-licence image (author, licence, source) and
  carries the trademark notice for official crests.

## Results (local database, after following every built-in league preset)

| Type | Total | Authentic image, loads | Placeholder | Broken |
|---|---|---|---|---|
| Sport category image | 8 | 8 (Unsplash, credited) | 0 | 0 |
| Competition logo | 20 | 15 | 5 | 0 |
| Team crest | 44 | 37 | 7 | 0 |
| Athlete photo | 4 | 0 | 4 | 0 |
| **Total** | **76** | **60** | **16** | **0** |

**Same image on two different entities: 0.** Bundled static files referenced by the code: 41, missing: 0.

**Competitions with the official TheSportsDB badge** (provider id in brackets):

- Football: UEFA Champions League (4480), UEFA Europa League (4481), English Premier League (4328),
  La Liga (4335), Bundesliga (4331), Serie A (4332), Ligue 1 (4334)
- UFC (4443) and Boxing (4445)
- Tennis: ATP (4464), WTA (4517)
- Basketball: NBA (4387), EuroLeague (4546)
- Formula 1 (4370)
- Volleyball: CEV Challenge Cup (5614). This preset is new; the id was checked against the TheSportsDB API.

The FIFA World Cup preset (4429) returned no current events, so it created no logo row.

**Teams with the official crest:** 37 clubs, among them:

- Football: Arsenal, Tottenham, Fulham, Brentford, Bournemouth, Atlético Madrid, Athletic Bilbao,
  Sevilla, Rayo Vallecano, Elche, Stuttgart, Schalke 04, Hamburg, Marseille, Nice, Toulouse,
  Auxerre, Fiorentina, Udinese, Cagliari, Fenerbahçe, Olympiacos, Celje, Viktoria Plzeň, LASK,
  Bodø/Glimt and others
- Basketball: Golden State Warriors, New Orleans Pelicans, New York Knicks, Charlotte Hornets,
  Žalgiris, Baskonia, Olimpia Milano, Bayern München Basketball
- Volleyball: Akaa-Volley

Each crest is mapped to the club's TheSportsDB team id.

**Placeholders, and why:**

- Six fictional seed teams: Samarkand Lions, Bukhara Falcons, Tashkent Eagles, Khiva Wolves,
  Fergana Comets and Namangan Titans.
- Five fictional seed competitions ("Sample …").
- Four fictional seed athletes: Aziz Karimov, Emre Yıldız, Laylo Rashidova and Elif Demir.

These entities do not exist, so no authentic image exists. Giving them a logo or a stranger's photo
would break the "no improvised or unrelated images" rule, so they keep the placeholder on purpose.
Delete the seed data before launch, or keep it unpublished.

**TSV Jona Volleyball** is a real club, but TheSportsDB has no crest for it and Wikimedia Commons
has no freely licensed one. It stays a placeholder until the club supplies a file.

**Rendering verified in the browser** (desktop 1440×900 and mobile 375×812):

- Pages checked: home, event page, sport page, search, Mini App home, admin registry, `/credits`.
- Every `<img>` on those pages loaded (0 broken).
- The block/unblock flow was tested on the Olympiacos crest. It switched to the placeholder on the
  event page, then the same crest came back.

## Sources and licensing status

| Source | Used for | Status |
|---|---|---|
| Unsplash (`public/assets`) | 8 sport photographs, hero, ambient | **Licensed** — Unsplash License, commercial use allowed. Authors credited in `ASSETS.md` and on `/credits`. |
| Phosphor Icons / Lucide | Sport glyphs and UI icons | **Licensed** — MIT / ISC. |
| TheSportsDB | 15 competition badges, 37 club crests | **Official marks, permission not on file.** The files are the genuine club/league logos, matched by provider id. TheSportsDB's terms say its Creative Commons licence "does not relicense third-party photographs, logos", grant no trademark rights, and require logos to be used "as is". The free key is for development; a public or commercial site needs a paid TheSportsDB plan. Every row is marked `TRADEMARK_UNCLEARED` in the registry. |
| football-data.org, API-SPORTS | Crests when those feeds are used | **Permission not on file.** football-data.org publishes no crest terms (its terms page returns 404); the API-SPORTS terms page could not be reached (403). |
| ACHİ TV logo (`public/brand/`) | Header, footer, admin, Mini App, favicon / app icons, loading screens, 404, Open Graph | **Supplied by the owner** (2026-12-10) as the official logo. Stored byte-for-byte (SHA-256 `1822b4f3…032be2`); other files are downscaled copies only. The artwork contains athletes' likenesses and third-party marks; the owner holds the rights to it. |
| Wikimedia Commons (via Wikidata P18 / P154) | Athlete photos and the few club/league logos hosted there | **Open licence** (CC BY, CC BY-SA, CC0, public domain). Non-commercial and no-derivatives licences are rejected. Author and licence are stored and shown on `/credits`. Most club crests are **not** on Commons (Arsenal and Manchester United have no free logo file), so Commons is mainly a source of athlete photos. |

**What "official" means here.** Club crests and league logos are trademarks. They may appear only to
identify the teams in a fixture: they are never altered, recoloured or redrawn, and they never
suggest endorsement. `/credits` states this and links to the takedown form, and the admin can block
any image in one step.

**Before a public launch, one of these is required:**

1. A paid TheSportsDB (or other data provider) plan whose terms cover logo display.
2. Permission from the rights holders, recorded in **Rights → Permission reference**.

## Incorrect or duplicate assets removed

- **Inconsistent placeholders** — three different fallback styles on the event page, hero and
  search were replaced by `<EntityImage>`.
- **Crests missing in search** — search read only uploaded images and ignored the provider crest,
  while match cards showed it. Search now uses the shared resolver.
- **Broken-image risk** — images had no error fallback, so a dead provider URL showed a broken icon
  or an empty circle. Fixed.
- **Competition logos were never shown** — they now appear on the event page breadcrumb and in search.
- **Athlete logos were never refreshed** — a changed provider URL was ignored for existing athletes.
  Fixed, with the block check applied.
- No AI-generated, drawn or imitation logos were found in the project, and none were added.
- No image was found attached to the wrong entity, and no image is used by two entities.

## Remaining work

1. **Licensing decision (owner).** Choose the paid data-provider plan, or obtain permission, before
   the site goes public. Record it under Rights for each crest, or once in the notes.
2. **Athlete photographs.** The TheSportsDB free tier returns UFC, boxing, tennis and F1 events as
   titled events without athlete records, so the local database has no real athletes yet. When real
   athletes arrive (paid feed or admin entry), use **Find licensed image** for each one. For example,
   a live test found Islam Makhachev's Commons portrait (CC BY 3.0). Confirm each person by hand.
3. **National teams.** No national-team fixtures were in the feeds at audit time; the World Cup
   preset returned no current events. They will get provider crests through the same path when they
   appear.
4. **Production.** The production database has no events yet, and this code is not deployed (Railway
   deployment is waiting for GitHub access). After deployment, open Admin → Logos and images →
   **Re-check all**, or wait for the daily job, and review the "Permission not on file" and
   "Broken" filters.
5. **Brand mark — done.** The owner-supplied original logo replaced the temporary mark on
   2026-12-10 (see the sources table above and `ASSETS.md`). The **bot profile photo** must be
   uploaded by the owner through @BotFather (`/setuserpic`, file `public/brand/achi-tv-logo-512.png`).
   This project does not set it through the Bot API.
6. **Telegram bot.** It sends text only, with no images, so it has nothing to audit. If photo
   messages are added, use the same resolver.
7. **Fictional seed data.** Production never loads it (`prisma/seed.ts` refuses `--with-samples` when `NODE_ENV=production`). In the local database the five sample events are unpublished.
