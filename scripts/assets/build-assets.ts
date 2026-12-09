/**
 * Builds the optimized static asset set in public/assets from licensed sources.
 *
 *   npx tsx scripts/assets/build-assets.ts <dir-with-original-photos>
 *
 * Photos: originals downloaded from Unsplash (see ASSETS.md for every source URL and author),
 *         named <key>.jpg. They are cropped to fixed aspect ratios and encoded as WebP.
 * Icons:  Phosphor Icons (MIT) duotone glyphs exported from @iconify-json/ph as standalone SVGs.
 */
import { mkdir, writeFile, stat } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { getIconData, iconToSVG, iconToHTML, replaceIDs } from "@iconify/utils";
import phosphor from "@iconify-json/ph/icons.json" with { type: "json" };
import { SPORT_ICON_GLYPHS } from "../../src/lib/sport-assets";

const out = path.resolve("public/assets");
const raw = process.argv[2];

type Variant = { dir: string; width: number; height: number; quality: number; position?: string };
const PHOTO_VARIANTS: Variant[] = [
  { dir: "banners", width: 1920, height: 1080, quality: 70 }, // 16:9 event and competition banners
  { dir: "thumbnails", width: 768, height: 432, quality: 66 }, // 16:9 cards
  { dir: "sports", width: 640, height: 640, quality: 68, position: sharp.strategy.attention as unknown as string }, // 1:1 category art
];

const SPORT_PHOTOS = ["football", "mma", "tennis", "basketball", "volleyball", "boxing", "motorsport", "other"];

async function photo(src: string, dest: string, v: Omit<Variant, "dir">) {
  await sharp(src)
    .resize(v.width, v.height, { fit: "cover", position: v.position ?? "centre" })
    .webp({ quality: v.quality, effort: 6 })
    .toFile(dest);
  const { size } = await stat(dest);
  console.log(`  ${path.relative(out, dest).padEnd(34)} ${v.width}x${v.height}  ${(size / 1024).toFixed(0)} KB`);
}

async function buildPhotos() {
  if (!raw) {
    console.log("No photo directory given — skipping photos (icons only).");
    return;
  }
  for (const v of PHOTO_VARIANTS) await mkdir(path.join(out, v.dir), { recursive: true });
  for (const key of SPORT_PHOTOS) {
    for (const v of PHOTO_VARIANTS) await photo(path.join(raw, `${key}.jpg`), path.join(out, v.dir, `${key}.webp`), v);
  }
  // Home hero: wide desktop crop and a portrait mobile crop.
  await photo(path.join(raw, "hero.jpg"), path.join(out, "banners", "hero-wide.webp"), { width: 2400, height: 1030, quality: 70 });
  await photo(path.join(raw, "hero.jpg"), path.join(out, "banners", "hero-mobile.webp"), { width: 900, height: 1200, quality: 68, position: sharp.strategy.attention as unknown as string });
  // Ambient stadium-light background for empty states and promotional sections.
  await photo(path.join(raw, "ambient.jpg"), path.join(out, "banners", "ambient.webp"), { width: 1600, height: 900, quality: 66 });
}

async function buildIcons() {
  const dir = path.join(out, "icons", "sports");
  await mkdir(dir, { recursive: true });
  for (const [key, glyph] of Object.entries(SPORT_ICON_GLYPHS)) {
    const data = getIconData(phosphor, glyph);
    if (!data) throw new Error(`Phosphor icon "${glyph}" not found`);
    const svg = iconToSVG(data, { height: "auto" });
    const html = iconToHTML(replaceIDs(svg.body), { ...svg.attributes, fill: "currentColor" });
    await writeFile(path.join(dir, `${key}.svg`), `${html}\n`);
  }
  console.log(`  icons/sports/*.svg               ${Object.keys(SPORT_ICON_GLYPHS).length} Phosphor duotone glyphs`);
}

await buildPhotos();
await buildIcons();
