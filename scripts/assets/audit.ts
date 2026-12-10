/**
 * Asset audit (same code the admin "Re-check all" button runs).
 *
 *   npm run assets:audit                 # rebuild the registry, check every image, print a report
 *   npm run assets:audit -- --json out   # also write the registry rows to a JSON file
 *
 * Writes only the AssetRecord registry table; entity images are never changed here.
 * Also checks that every bundled static asset referenced by the app exists.
 */
import "dotenv/config";
import { existsSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { prisma } from "../../src/server/db";
import { syncAssetRegistry } from "../../src/server/assets/sync";
import { effectiveRights } from "../../src/server/assets/registry";
import { HERO_ART, AMBIENT_ART, SPORT_ICON_KEYS, sportArtwork, sportIconUrl } from "../../src/lib/sport-assets";

async function main() {
  const jsonOut = process.argv.includes("--json") ? process.argv[process.argv.indexOf("--json") + 1] : null;

  // 1. bundled static files
  const statics = new Set<string>([HERO_ART.wide, HERO_ART.mobile, AMBIENT_ART]);
  for (const k of [...SPORT_ICON_KEYS, "unknown"]) {
    const a = sportArtwork(k);
    statics.add(a.banner).add(a.thumbnail).add(a.square).add(sportIconUrl(k));
  }
  const missingStatic = [...statics].filter((p) => !existsSync(join(process.cwd(), "public", p)));
  console.log(`Static assets: ${statics.size} referenced, ${missingStatic.length} missing`, missingStatic);

  // 2. entity images
  const summary = await syncAssetRegistry();
  const rows = await prisma.assetRecord.findMany({ orderBy: [{ kind: "asc" }, { sportSlug: "asc" }, { entityName: "asc" }] });
  for (const r of rows) {
    const rights = effectiveRights(r);
    const state = rights === "BLOCKED" ? "BLOCKED" : !r.url ? "PLACEHOLDER" : r.ok ? "OK" : `BROKEN(${r.httpStatus ?? "net"})`;
    console.log([r.kind.padEnd(16), state.padEnd(13), rights.padEnd(19), `${r.sportSlug}/${r.entityName}`.slice(0, 44).padEnd(44), `${r.provider ?? "-"}:${r.providerId ?? "-"}`].join(" "));
  }

  // 3. consistency: one image per entity is guaranteed by the resolver; flag one image used by different entities
  const byUrl = new Map<string, string[]>();
  for (const r of rows) if (r.url && r.kind !== "SPORT_IMAGE") byUrl.set(r.url, [...(byUrl.get(r.url) ?? []), `${r.kind}:${r.entityName}`]);
  const shared = [...byUrl.entries()].filter(([, v]) => v.length > 1);

  console.log("\nSummary", JSON.stringify(summary.byKind));
  console.log(`Total ${summary.total}: ok ${summary.ok}, placeholder ${summary.placeholder}, broken ${summary.broken}`);
  console.log(`Same image on different entities: ${shared.length}`, shared);
  if (jsonOut) writeFileSync(jsonOut, JSON.stringify({ generatedAt: new Date().toISOString(), summary, missingStatic, shared, rows }, null, 2));
  await prisma.$disconnect();
  if (missingStatic.length || summary.broken) process.exitCode = 1;
}

void main();
