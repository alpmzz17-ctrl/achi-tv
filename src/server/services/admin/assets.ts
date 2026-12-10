import type { AssetKind, AssetRights, Prisma } from "@/generated/prisma/client";
import { prisma } from "../../db";
import { Errors } from "../../http";
import { invalidate, CacheNS } from "../../cache";
import { effectiveRights } from "../../assets/registry";
import { refreshAssetRecord } from "../../assets/sync";
import { audit } from "../audit";

type Actor = { id: string; ip?: string | null };

export type AssetFilter = "all" | "ok" | "broken" | "placeholder" | "uncleared" | "open" | "blocked";

export type AssetListQuery = { kind?: AssetKind; filter?: AssetFilter; q?: string; page: number; pageSize: number };

function whereFor(q: AssetListQuery): Prisma.AssetRecordWhereInput {
  const where: Prisma.AssetRecordWhereInput = {};
  if (q.kind) where.kind = q.kind;
  if (q.q) where.entityName = { contains: q.q, mode: "insensitive" };
  switch (q.filter) {
    case "ok":
      where.ok = true;
      break;
    case "broken":
      where.ok = false;
      where.url = { not: null };
      where.NOT = { rightsOverride: "BLOCKED" };
      break;
    case "placeholder":
      where.url = null;
      break;
    case "uncleared":
      where.OR = [{ rightsOverride: null, rights: { in: ["TRADEMARK_UNCLEARED", "UNKNOWN"] } }, { rightsOverride: { in: ["TRADEMARK_UNCLEARED", "UNKNOWN"] } }];
      where.url = { not: null };
      break;
    case "open":
      where.OR = [{ rightsOverride: null, rights: { in: ["OPEN_LICENSE", "OWNED", "LICENSED"] } }, { rightsOverride: { in: ["OPEN_LICENSE", "OWNED", "LICENSED"] } }];
      break;
    case "blocked":
      where.rightsOverride = "BLOCKED";
      break;
  }
  return where;
}

export async function listAssetRecords(q: AssetListQuery) {
  const where = whereFor(q);
  const [items, total, lastChecked] = await prisma.$transaction([
    prisma.assetRecord.findMany({ where, orderBy: [{ kind: "asc" }, { sportSlug: "asc" }, { entityName: "asc" }], skip: (q.page - 1) * q.pageSize, take: q.pageSize }),
    prisma.assetRecord.count({ where }),
    prisma.assetRecord.aggregate({ _max: { checkedAt: true } }),
  ]);
  return { items: items.map((r) => ({ ...r, effectiveRights: effectiveRights(r) })), total, lastCheckedAt: lastChecked._max.checkedAt };
}

export async function assetSummary() {
  const rows = await prisma.assetRecord.findMany({ select: { kind: true, url: true, ok: true, rights: true, rightsOverride: true } });
  const by: Record<string, { total: number; ok: number; broken: number; placeholder: number; uncleared: number; open: number; blocked: number }> = {};
  for (const r of rows) {
    const s = (by[r.kind] ??= { total: 0, ok: 0, broken: 0, placeholder: 0, uncleared: 0, open: 0, blocked: 0 });
    const rights = effectiveRights(r);
    s.total++;
    if (rights === "BLOCKED") s.blocked++;
    else if (!r.url) s.placeholder++;
    else if (r.ok) s.ok++;
    else s.broken++;
    if (r.url && (rights === "TRADEMARK_UNCLEARED" || rights === "UNKNOWN")) s.uncleared++;
    if (rights === "OPEN_LICENSE" || rights === "OWNED" || rights === "LICENSED") s.open++;
  }
  return by;
}

async function detachImage(kind: AssetKind, entityId: string, origin: string) {
  if (origin === "upload") {
    if (kind === "TEAM_CREST") await prisma.team.update({ where: { id: entityId }, data: { logoId: null } });
    else if (kind === "COMPETITION_LOGO") await prisma.competition.update({ where: { id: entityId }, data: { logoId: null } });
    else if (kind === "ATHLETE_PHOTO") await prisma.athlete.update({ where: { id: entityId }, data: { photoId: null } });
    else await prisma.sportCategory.update({ where: { id: entityId }, data: { imageId: null } });
  } else if (origin === "provider") {
    if (kind === "TEAM_CREST") await prisma.team.update({ where: { id: entityId }, data: { externalLogoUrl: null } });
    else if (kind === "COMPETITION_LOGO") await prisma.competition.update({ where: { id: entityId }, data: { externalLogoUrl: null } });
    else if (kind === "ATHLETE_PHOTO") await prisma.athlete.update({ where: { id: entityId }, data: { externalLogoUrl: null } });
  }
}

async function reattachImage(kind: AssetKind, entityId: string, rec: { origin: string; url: string | null; localPath: string | null }) {
  if (rec.origin === "upload" && rec.localPath) {
    const media = await prisma.mediaAsset.findUnique({ where: { key: rec.localPath }, select: { id: true } });
    if (!media) return;
    if (kind === "TEAM_CREST") await prisma.team.update({ where: { id: entityId }, data: { logoId: media.id } });
    else if (kind === "COMPETITION_LOGO") await prisma.competition.update({ where: { id: entityId }, data: { logoId: media.id } });
    else if (kind === "ATHLETE_PHOTO") await prisma.athlete.update({ where: { id: entityId }, data: { photoId: media.id } });
    else await prisma.sportCategory.update({ where: { id: entityId }, data: { imageId: media.id } });
  } else if (rec.origin === "provider" && rec.url) {
    if (kind === "TEAM_CREST") await prisma.team.update({ where: { id: entityId }, data: { externalLogoUrl: rec.url } });
    else if (kind === "COMPETITION_LOGO") await prisma.competition.update({ where: { id: entityId }, data: { externalLogoUrl: rec.url } });
    else if (kind === "ATHLETE_PHOTO") await prisma.athlete.update({ where: { id: entityId }, data: { externalLogoUrl: rec.url } });
  }
}

/**
 * Records an administrator's rights decision. BLOCKED removes the image from the entity everywhere
 * (website, Mini App, admin) and stops data imports from bringing it back; lifting the block restores it.
 */
export async function setAssetRights(id: string, input: { rightsOverride: AssetRights | null; permissionRef?: string | null; notes?: string | null }, actor: Actor) {
  const rec = await prisma.assetRecord.findUnique({ where: { id } });
  if (!rec) throw Errors.notFound("Asset not found");
  if (input.rightsOverride === "LICENSED" && !input.permissionRef?.trim()) throw Errors.badRequest("A permission reference is required for LICENSED");
  const wasBlocked = rec.rightsOverride === "BLOCKED";
  const block = input.rightsOverride === "BLOCKED";
  await prisma.assetRecord.update({ where: { id }, data: { rightsOverride: input.rightsOverride, permissionRef: input.permissionRef?.trim() || null, notes: input.notes?.trim() || null } });
  if (block && !wasBlocked) await detachImage(rec.kind, rec.entityId, rec.origin);
  if (wasBlocked && !block) await reattachImage(rec.kind, rec.entityId, rec);
  await invalidate(CacheNS.events, CacheNS.categories);
  await refreshAssetRecord(rec.kind, rec.entityId);
  await audit({ actorId: actor.id, action: "asset.rights", entityType: rec.kind, entityId: rec.entityId, summary: `${rec.entityName}: ${input.rightsOverride ?? "auto"}`, ip: actor.ip });
  return prisma.assetRecord.findUnique({ where: { id } });
}
