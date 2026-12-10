# Visual assets — sources and licenses

Every image and icon shipped in `public/assets` is listed here with its source and license.
Nothing is hotlinked: all files are stored locally, cropped to fixed aspect ratios and encoded as WebP.
Rebuild them with `npm run assets:build -- <folder-with-original-photos>` (see `scripts/assets/build-assets.ts`).

## Layout

| Folder | Contents | Size |
|---|---|---|
| `public/assets/banners/<sport>.webp` | 16:9 sport banners (event stage, sport pages, share images) | 1920×1080 |
| `public/assets/thumbnails/<sport>.webp` | 16:9 event-card covers | 768×432 |
| `public/assets/sports/<sport>.webp` | 1:1 category artwork (home sport grid) | 640×640 |
| `public/assets/banners/hero-wide.webp`, `hero-mobile.webp` | Home hero, desktop 21:9 and mobile 3:4 crops | 2400×1030, 900×1200 |
| `public/assets/banners/ambient.webp` | Stadium-light backdrop for empty states and promotional banners | 1600×900 |
| `public/assets/icons/sports/<key>.svg` | Sport glyphs (Phosphor duotone) | 256×256 viewBox |

Uploaded images (event covers, team logos, category images, banners) always take precedence over
these defaults; the defaults are used only when an admin has not uploaded artwork.

## Club crests, competition logos and athlete photos

These are not bundled. Each one is resolved per entity: an image stored by ACHİ TV, then the
provider's official mark, then the neutral initials placeholder. Every image is tracked in the
`AssetRecord` registry with its source, provider id, licence and load status. Manage it in Admin →
Logos and images, and run `npm run assets:audit` from the command line. Findings and licensing
status are in [`docs/ASSETS_AUDIT.md`](docs/ASSETS_AUDIT.md). Open-licence images are credited on `/credits`.

## Photographs — Unsplash License

Free to use commercially and non-commercially, no permission needed; attribution is appreciated and
given below. The license does not allow selling unaltered copies or building a competing image
service. Photos were chosen with the "Free" license filter (no Unsplash+ content).
License: https://unsplash.com/license

| File key | Photo | Photographer (Unsplash profile) |
|---|---|---|
| `football` | https://unsplash.com/photos/high-angel-photography-of-football-stadium-70YxSTWa2Zw | Mario Klassen (@marioklassen) |
| `hero-wide`, `hero-mobile` | https://unsplash.com/photos/a-soccer-stadium-filled-with-lots-of-people-yKHZ65nuEtE | @howardbouchevereau |
| `mma` | https://unsplash.com/photos/two-fighters-grappling-inside-a-cage-CtmroEwoSKY | @gfrshoots |
| `tennis` | https://unsplash.com/photos/a-crowded-tennis-stadium-with-a-clay-court-at-night-R7-hmmcehXA | @ashwintanjore |
| `basketball` | https://unsplash.com/photos/basketball-game-in-a-packed-arena-with-cheering-crowd-K1mHKvRceng | @stevedimatteo |
| `boxing` | https://unsplash.com/photos/boxers-sparring-in-inglewood-arena-lUK16p_JtCM | @jmuniz |
| `motorsport` | https://unsplash.com/photos/race-car-on-track-with-curbs-M5s9Ffs1KqU | @clementdelacre |
| `volleyball` | https://unsplash.com/photos/a-group-of-men-playing-a-game-of-volleyball-Iuhme32mv9I | @horseratbros |
| `other` | https://unsplash.com/photos/a-dark-stadium-filled-with-a-crowd-and-bright-lights-LltQTIsNbT8 | @leshatuman |
| `ambient` | https://unsplash.com/photos/a-group-of-lights-that-are-in-the-dark-pEDaJ9obTBQ | @warnershawmedia |

The photographs are generic sport imagery. They do not depict ACHİ TV broadcasts and are not used
to suggest that any league, team or athlete endorses the service.

## Icons

| Use | Library | License |
|---|---|---|
| Sport glyphs (`public/assets/icons/sports`) — soccer ball, MMA fist, tennis ball, basketball, volleyball, boxing glove, checkered flag (motorsport), American football, hockey, cricket, baseball, golf, table tennis, trophy | [Phosphor Icons](https://phosphoricons.com) duotone, exported from `@iconify-json/ph` | MIT — https://github.com/phosphor-icons/core/blob/main/LICENSE |
| Interface and navigation icons | [Lucide](https://lucide.dev) (`lucide-react`) | ISC — https://github.com/lucide-icons/lucide/blob/main/LICENSE |

Sport glyphs are rendered with a CSS mask so they take the sport's accent colour while keeping the
duotone layer; one stroke family (Phosphor) is used for every sport so the set stays consistent.

## Brand mark

The official ACHİ TV logo was supplied by the owner on 2026-12-10 (circular "ACHİ TV LIVE" badge,
1254×1254 PNG). It is stored **unchanged** as `public/brand/achi-tv-logo.png`
(SHA-256 `1822b4f3aff77cfb9d84d6f6db8a288e4ee48eb879562b283418c40727032be2`).

`scripts/assets/brand-logo.mjs` writes downscaled copies of that same file. Only the pixel size
changes; nothing is cropped, recoloured or redrawn.

| File | Size | Used for |
|---|---|---|
| `achi-tv-logo-160.webp` | 160 px | Header, footer, admin, Mini App (`BrandLogo` ≤ 80 px) |
| `achi-tv-logo-384.webp` | 384 px | Loading screens, 404 (`BrandLogo` > 80 px) |
| `achi-tv-logo-512.png` | 512 px | Open Graph image; Telegram bot profile photo (upload via @BotFather → /setuserpic) |
| `achi-tv-logo-192.png` | 192 px | Android / PWA icon |
| `apple-touch-icon.png` | 180 px | iOS home-screen icon |
| `favicon-32.png`, `favicon-48.png` | 32 / 48 px | Browser favicon |

`src/components/brand.tsx` (`BrandLogo`, `BrandMark`) renders the logo everywhere. The temporary
play-glyph mark and `public/icon.svg` were removed.

The logo artwork shows athletes and third-party marks. Rights to the artwork are held by the
owner, who supplied it.

## Animation

Motion uses the `motion` library (MIT) for subtle entrance transitions and CSS for the LIVE pulse.
No Lottie/Lordicon files are bundled: their free catalogues require an account to download and
per-asset license checks; add them under `public/assets/animations/` with an entry in this file.
