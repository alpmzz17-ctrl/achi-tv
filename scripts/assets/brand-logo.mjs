// Copies the owner-supplied ACHİ TV logo into public/brand unchanged and writes downscaled copies
// (favicon, app icons, UI sizes). Only the pixel size changes: no cropping, recolouring or redrawing.
//   node scripts/assets/brand-logo.mjs <path-to-original.png>
import { copyFileSync, mkdirSync } from "node:fs";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import sharp from "sharp";

const src = process.argv[2];
if (!src) throw new Error("usage: node scripts/assets/brand-logo.mjs <original.png>");
const out = "public/brand";
mkdirSync(out, { recursive: true });
copyFileSync(src, `${out}/achi-tv-logo.png`);
console.log("original", createHash("sha256").update(readFileSync(src)).digest("hex"));

const resize = (size) => sharp(src).resize(size, size, { fit: "contain", kernel: "lanczos3", background: { r: 0, g: 0, b: 0, alpha: 0 } });
const jobs = [
  [512, "png", "achi-tv-logo-512.png"],
  [192, "png", "achi-tv-logo-192.png"],
  [180, "png", "apple-touch-icon.png"],
  [48, "png", "favicon-48.png"],
  [32, "png", "favicon-32.png"],
  [384, "webp", "achi-tv-logo-384.webp"],
  [160, "webp", "achi-tv-logo-160.webp"],
];
for (const [size, fmt, name] of jobs) {
  const img = resize(size);
  await (fmt === "png" ? img.png({ compressionLevel: 9 }) : img.webp({ quality: 92, alphaQuality: 100, smartSubsample: true })).toFile(`${out}/${name}`);
  console.log(name);
}
