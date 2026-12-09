import type { z } from "zod";
import { prisma } from "../../db";
import { invalidate, CacheNS } from "../../cache";
import { Errors } from "../../http";
import { slugify } from "@/lib/format";
import type { athleteInput, categoryInput, competitionInput, teamInput } from "../../validation";
import { audit } from "../audit";

type Actor = { id: string; ip?: string | null };

// ───────────── sport categories ─────────────

export async function listAdminCategories() {
  const rows = await prisma.sportCategory.findMany({
    include: { image: true, _count: { select: { events: true, competitions: true, teams: true, athletes: true } } },
    orderBy: [{ sortOrder: "asc" }, { slug: "asc" }],
  });
  return rows.map((c) => ({
    id: c.id,
    slug: c.slug,
    names: c.names,
    icon: c.icon,
    accent: c.accent,
    imageId: c.imageId,
    imageUrl: c.image?.url ?? null,
    sortOrder: c.sortOrder,
    isActive: c.isActive,
    counts: c._count,
  }));
}

export async function createCategory(input: z.infer<typeof categoryInput>, actor: Actor) {
  const c = await prisma.sportCategory.create({ data: { ...input, accent: input.accent ?? null, imageId: input.imageId ?? null } });
  await invalidate(CacheNS.categories, CacheNS.events);
  await audit({ actorId: actor.id, action: "category.create", entityType: "SportCategory", entityId: c.id, summary: c.slug, ip: actor.ip });
  return c;
}

export async function updateCategory(id: string, input: z.infer<typeof categoryInput>, actor: Actor) {
  const c = await prisma.sportCategory.update({ where: { id }, data: { ...input, accent: input.accent ?? null, imageId: input.imageId ?? null } });
  await invalidate(CacheNS.categories, CacheNS.events);
  await audit({ actorId: actor.id, action: "category.update", entityType: "SportCategory", entityId: id, summary: c.slug, ip: actor.ip });
  return c;
}

export async function deleteCategory(id: string, actor: Actor) {
  const c = await prisma.sportCategory.findUnique({ where: { id }, include: { _count: { select: { events: true, competitions: true, teams: true, athletes: true } } } });
  if (!c) throw Errors.notFound("Category not found");
  const used = c._count.events + c._count.competitions + c._count.teams + c._count.athletes;
  if (used > 0) throw Errors.conflict("Category is in use. Deactivate it instead, or move its events, competitions, teams and athletes first.", c._count);
  await prisma.sportCategory.delete({ where: { id } });
  await invalidate(CacheNS.categories);
  await audit({ actorId: actor.id, action: "category.delete", entityType: "SportCategory", entityId: id, summary: c.slug, ip: actor.ip });
}

export async function reorderCategories(ids: string[], actor: Actor) {
  await prisma.$transaction(ids.map((id, i) => prisma.sportCategory.update({ where: { id }, data: { sortOrder: (i + 1) * 10 } })));
  await invalidate(CacheNS.categories);
  await audit({ actorId: actor.id, action: "category.reorder", entityType: "SportCategory", summary: `${ids.length} categories`, ip: actor.ip });
}

// ───────────── competitions / teams / athletes ─────────────

async function freeSlug(model: "competition" | "team" | "athlete", base: string, excludeId?: string) {
  const root = slugify(base) || model;
  let candidate = root;
  for (let i = 2; i < 200; i++) {
    const where = { slug: candidate, ...(excludeId ? { id: { not: excludeId } } : {}) };
    const clash =
      model === "competition" ? await prisma.competition.findFirst({ where }) : model === "team" ? await prisma.team.findFirst({ where }) : await prisma.athlete.findFirst({ where });
    if (!clash) return candidate;
    candidate = `${root}-${i}`;
  }
  return `${root}-${Date.now()}`;
}

export async function listCatalog(kind: "competitions" | "teams" | "athletes", q: { q?: string; sportId?: string; page: number; pageSize: number }) {
  const name = q.q ? { name: { contains: q.q, mode: "insensitive" as const } } : {};
  const sport = q.sportId ? { sportId: q.sportId } : {};
  const skip = (q.page - 1) * q.pageSize;
  if (kind === "competitions") {
    const where = { ...name, ...sport };
    const [items, total] = await prisma.$transaction([
      prisma.competition.findMany({ where, include: { sport: true, logo: true, _count: { select: { events: true } } }, orderBy: { name: "asc" }, skip, take: q.pageSize }),
      prisma.competition.count({ where }),
    ]);
    return { items, total };
  }
  if (kind === "teams") {
    const where = { ...name, ...sport };
    const [items, total] = await prisma.$transaction([
      prisma.team.findMany({ where, include: { sport: true, logo: true, _count: { select: { participants: true } } }, orderBy: { name: "asc" }, skip, take: q.pageSize }),
      prisma.team.count({ where }),
    ]);
    return { items, total };
  }
  const where = { ...name, ...sport };
  const [items, total] = await prisma.$transaction([
    prisma.athlete.findMany({ where, include: { sport: true, photo: true, _count: { select: { participants: true } } }, orderBy: { name: "asc" }, skip, take: q.pageSize }),
    prisma.athlete.count({ where }),
  ]);
  return { items, total };
}

export async function upsertCompetition(id: string | null, input: z.infer<typeof competitionInput>, actor: Actor) {
  const slug = await freeSlug("competition", input.slug ?? input.name, id ?? undefined);
  const data = { ...input, slug, shortName: input.shortName ?? null, country: input.country ?? null, season: input.season ?? null, logoId: input.logoId ?? null };
  const c = id ? await prisma.competition.update({ where: { id }, data }) : await prisma.competition.create({ data });
  await invalidate(CacheNS.events);
  await audit({ actorId: actor.id, action: id ? "competition.update" : "competition.create", entityType: "Competition", entityId: c.id, summary: c.name, ip: actor.ip });
  return c;
}

export async function upsertTeam(id: string | null, input: z.infer<typeof teamInput>, actor: Actor) {
  const slug = await freeSlug("team", input.slug ?? input.name, id ?? undefined);
  const data = { ...input, slug, shortName: input.shortName ?? null, country: input.country ?? null, logoId: input.logoId ?? null };
  const t = id ? await prisma.team.update({ where: { id }, data }) : await prisma.team.create({ data });
  await invalidate(CacheNS.events);
  await audit({ actorId: actor.id, action: id ? "team.update" : "team.create", entityType: "Team", entityId: t.id, summary: t.name, ip: actor.ip });
  return t;
}

export async function upsertAthlete(id: string | null, input: z.infer<typeof athleteInput>, actor: Actor) {
  const slug = await freeSlug("athlete", input.slug ?? input.name, id ?? undefined);
  const data = { ...input, slug, country: input.country ?? null, photoId: input.photoId ?? null };
  const a = id ? await prisma.athlete.update({ where: { id }, data }) : await prisma.athlete.create({ data });
  await invalidate(CacheNS.events);
  await audit({ actorId: actor.id, action: id ? "athlete.update" : "athlete.create", entityType: "Athlete", entityId: a.id, summary: a.name, ip: actor.ip });
  return a;
}

export async function deleteCatalogItem(kind: "competitions" | "teams" | "athletes", id: string, actor: Actor) {
  // Event participants keep their display through SetNull; favorites/subscriptions cascade.
  if (kind === "competitions") await prisma.competition.delete({ where: { id } });
  else if (kind === "teams") await prisma.team.delete({ where: { id } });
  else await prisma.athlete.delete({ where: { id } });
  await invalidate(CacheNS.events);
  await audit({ actorId: actor.id, action: `${kind.slice(0, -1)}.delete`, entityType: kind, entityId: id, ip: actor.ip });
}
