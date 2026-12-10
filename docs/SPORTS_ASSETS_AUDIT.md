# Sports assets audit

Checked **2026-12-10 / 11**. No logo was invented, redrawn or AI-generated. The detailed
crest/photo registry audit is in `docs/ASSETS_AUDIT.md`. Licences of bundled files are in `ASSETS.md`.

## Status columns

| Column | Meaning |
|---|---|
| **Discovered** | The asset source was found. |
| **Evaluated** | Its licence and fit (right entity, right sport) were checked. |
| **Integrated** | It is used in the product through the central registry. |
| **Request tested** | The file or URL actually loads (HTTP 200), as checked by `npm run assets:audit` / the daily worker job. |
| **Waiting for access** | Rights or files only the owner can provide. |

## Summary

| Asset | Source | Licence | Discovered | Evaluated | Integrated | Request tested | Waiting for access |
|---|---|---|---|---|---|---|---|
| **ACHİ TV logo** | Owner-supplied original | Owner | ✅ | ✅ | ✅ header, footer, 404, loaders, admin, Mini App, favicons, OG image, PWA icons | ✅ | **Bot profile photo: owner sets it in @BotFather** (`/setuserpic`, file `public/brand/achi-tv-logo-512.png`) |
| Sport icons (15) | Phosphor Icons duotone, via `@iconify-json/ph` | MIT | ✅ | ✅ professional icon set, not hand-drawn | ✅ `public/assets/icons/sports/*.svg` | ✅ | — |
| **FC / eFootball icon (new)** | Phosphor `game-controller-duotone` | MIT | ✅ | ✅ | ✅ new category `efootball` | ✅ | — |
| Sport photographs (8) | Unsplash, credited on `/credits` | Unsplash License | ✅ | ✅ each matches its sport | ✅ banners, thumbnails, square | ✅ | — |
| Competition logos / team crests | TheSportsDB official badges, or Wikimedia Commons imports with author + licence | trademarks of their owners / CC | ✅ | ✅ | ✅ `resolveEntityImage()` | ✅ 60 of 76 authentic, 0 broken | official permission for commercial use of trademarks |
| OpenLigaDB team icons | Wikimedia / **imgur** links in the feed | mixed, unverified | ✅ | ❌ **not used**: unverified sources | — | — | — |
| Athlete photos | Wikidata/Commons, only after admin confirmation | CC | ✅ | ✅ | ✅ (admin tool) | — | an admin choosing photos |

## Centralized asset registry

**Where the data lives**

- Bundled sport assets: `src/lib/sport-assets.ts`. It holds the icon keys → Phosphor glyphs, the
  photo per sport and the photo credits.
- Logos and crests: the `AssetRecord` table. Each row stores the entity, source, author, licence,
  licence URL, local path, rights decision and load status.

**Managing it**

- Use Admin → **Logos and images** (`/admin/assets`).
- A blocked image disappears everywhere, and data imports cannot restore it.

**Missing images**

- Any missing or failing image shows the same initials placeholder. A broken image or a different
  club's crest is never shown.

## What was replaced in this round

- The **ACHİ TV logo** replaced the old text wordmark on every surface. It is generated from the
  owner's file by `scripts/assets/brand-logo.mjs`, which makes the webp/png sizes, the favicons and
  the apple-touch icon.
- **FC / eFootball** is a new sport category with the Phosphor game-controller icon. No photo of its
  own was added, so it uses the neutral stadium photo (`other`). A licensed esports photo can be
  added later through the same registry.
- Sport icons are not hand-drawn. They come from the Phosphor duotone set (MIT, a professional
  open-source icon family) and are exported unchanged by `scripts/assets/build-assets.ts`.

## Owner actions

1. Set the bot profile photo:
   - open @BotFather → `/setuserpic` → choose the bot;
   - send `public/brand/achi-tv-logo-512.png`.
2. Decide the licensing of club and competition trademarks for commercial use. This is the owner's
   decision. The registry records each permission.
