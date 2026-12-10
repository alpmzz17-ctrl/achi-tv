import { access } from "node:fs/promises";
import { join, resolve } from "node:path";
import type { AssetKind } from "@/generated/prisma/client";
import { prisma } from "../db";
import { logger } from "../logger";
import { uploadRoot } from "../storage";
import { assetRecord, type AssetRecordInput } from "./registry";

export type UrlCheck = { ok: boolean; status: number | null };
type Fetch = typeof fetch;

/** Does the image actually load? Local files are checked on disk, remote ones with a GET (image/* required). */
export async function checkImageUrl(url: string, fetchImpl: Fetch = fetch): Promise<UrlCheck> {
  if (url.startsWith("/")) {
    const isUpload = url.startsWith("/media/");
    const path = isUpload ? join(uploadRoot(), url.slice(1)) : join(resolve(process.cwd(), "public"), url.slice(1));
    try {
      await access(path);
      return { ok: true, status: 200 };
    } catch {
      return { ok: false, status: 404 };
    }
  }
  try {
    const res = await fetchImpl(url, { redirect: "follow", signal: AbortSignal.timeout(15_000), headers: { "User-Agent": "ACHI-TV asset audit/1.0" } });
    const type = res.headers.get("content-type") ?? "";
    await res.body?.cancel().catch(() => {});
    return { ok: res.ok && type.startsWith("image/"), status: res.status };
  } catch {
    return { ok: false, status: null };
  }
}

/** Registry rows for every sport, competition, team and athlete currently in the database. */
export async function buildAssetRecords(): Promise<AssetRecordInput[]> {
  const [sports, competitions, teams, athletes] = await Promise.all([
    prisma.sportCategory.findMany({ include: { image: true } }),
    prisma.competition.findMany({ include: { logo: true, sport: { select: { slug: true } } } }),
    prisma.team.findMany({ include: { logo: true, sport: { select: { slug: true } } } }),
    prisma.athlete.findMany({ include: { photo: true, sport: { select: { slug: true } } } }),
  ]);
  return [
    ...sports.map((s) => assetRecord("SPORT_IMAGE", { id: s.id, name: s.slug, sport: s.slug, icon: s.icon, upload: s.image })),
    ...competitions.map((c) => assetRecord("COMPETITION_LOGO", { ...c, sport: c.sport.slug, upload: c.logo })),
    ...teams.map((t) => assetRecord("TEAM_CREST", { ...t, sport: t.sport.slug, upload: t.logo })),
    ...athletes.map((a) => assetRecord("ATHLETE_PHOTO", { ...a, sport: a.sport.slug, upload: a.photo })),
  ];
}

async function pool<T>(items: T[], size: number, fn: (item: T) => Promise<void>) {
  let i = 0;
  await Promise.all(Array.from({ length: Math.min(size, items.length) }, async () => {
    while (i < items.length) await fn(items[i++]!);
  }));
}

/** Writes one record, keeping an administrator's rights decision while the image stays the same. */
export async function saveAssetRecord(r: AssetRecordInput, check: UrlCheck | null) {
  const existing = await prisma.assetRecord.findUnique({ where: { kind_entityId: { kind: r.kind, entityId: r.entityId } } });
  // A blocked image was removed from the entity: keep the row (and the blocked URL) so imports cannot bring it back.
  if (existing?.rightsOverride === "BLOCKED" && !r.url) {
    await prisma.assetRecord.update({ where: { id: existing.id }, data: { entityName: r.entityName, sportSlug: r.sportSlug, ok: false, checkedAt: new Date() } });
    return;
  }
  const sameImage = existing?.url === r.url;
  const data = {
    ...r,
    ok: r.url ? Boolean(check?.ok) : false,
    httpStatus: check?.status ?? null,
    checkedAt: check ? new Date() : (existing?.checkedAt ?? null),
    rightsOverride: sameImage ? (existing?.rightsOverride ?? null) : null,
    permissionRef: sameImage ? (existing?.permissionRef ?? null) : null,
  };
  await prisma.assetRecord.upsert({ where: { kind_entityId: { kind: r.kind, entityId: r.entityId } }, create: data, update: data });
}

export type AssetAuditSummary = { total: number; ok: number; broken: number; placeholder: number; byKind: Record<string, { total: number; ok: number; broken: number; placeholder: number }> };

/** Rebuilds the whole registry and checks that every image loads. */
export async function syncAssetRegistry(opts: { check?: boolean; fetchImpl?: Fetch } = {}): Promise<AssetAuditSummary> {
  const check = opts.check ?? true;
  const records = await buildAssetRecords();
  const results = new Map<string, UrlCheck | null>();
  await pool(records, 6, async (r) => {
    const c = r.url && check ? await checkImageUrl(r.url, opts.fetchImpl) : null;
    results.set(`${r.kind}:${r.entityId}`, c);
    await saveAssetRecord(r, c);
  });

  // entities that no longer exist
  const keep = new Set(records.map((r) => `${r.kind}:${r.entityId}`));
  const all = await prisma.assetRecord.findMany({ select: { id: true, kind: true, entityId: true } });
  const stale = all.filter((a) => !keep.has(`${a.kind}:${a.entityId}`)).map((a) => a.id);
  if (stale.length) await prisma.assetRecord.deleteMany({ where: { id: { in: stale } } });

  const summary: AssetAuditSummary = { total: 0, ok: 0, broken: 0, placeholder: 0, byKind: {} };
  for (const r of records) {
    const k = (summary.byKind[r.kind] ??= { total: 0, ok: 0, broken: 0, placeholder: 0 });
    const c = results.get(`${r.kind}:${r.entityId}`);
    const state = !r.url ? "placeholder" : c?.ok || !check ? "ok" : "broken";
    k.total++;
    k[state]++;
    summary.total++;
    summary[state]++;
  }
  logger.info({ ...summary, byKind: undefined }, "asset registry synced");
  return summary;
}

/** Re-audits one entity after an upload, import or block. */
export async function refreshAssetRecord(kind: AssetKind, entityId: string) {
  let r: AssetRecordInput | null = null;
  if (kind === "SPORT_IMAGE") {
    const s = await prisma.sportCategory.findUnique({ where: { id: entityId }, include: { image: true } });
    if (s) r = assetRecord(kind, { id: s.id, name: s.slug, sport: s.slug, icon: s.icon, upload: s.image });
  } else if (kind === "COMPETITION_LOGO") {
    const c = await prisma.competition.findUnique({ where: { id: entityId }, include: { logo: true, sport: { select: { slug: true } } } });
    if (c) r = assetRecord(kind, { ...c, sport: c.sport.slug, upload: c.logo });
  } else if (kind === "TEAM_CREST") {
    const t = await prisma.team.findUnique({ where: { id: entityId }, include: { logo: true, sport: { select: { slug: true } } } });
    if (t) r = assetRecord(kind, { ...t, sport: t.sport.slug, upload: t.logo });
  } else {
    const a = await prisma.athlete.findUnique({ where: { id: entityId }, include: { photo: true, sport: { select: { slug: true } } } });
    if (a) r = assetRecord(kind, { ...a, sport: a.sport.slug, upload: a.photo });
  }
  if (r) await saveAssetRecord(r, r.url ? await checkImageUrl(r.url) : null);
}

/** True when an administrator blocked exactly this image for this entity (data imports must not restore it). */
export async function isBlockedImage(kind: AssetKind, entityId: string, url: string | null | undefined) {
  if (!url) return false;
  const r = await prisma.assetRecord.findUnique({ where: { kind_entityId: { kind, entityId } }, select: { rightsOverride: true, url: true } });
  return r?.rightsOverride === "BLOCKED" && r.url === url;
}
