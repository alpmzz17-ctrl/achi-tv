import { prisma } from "../../db";
import { invalidate, CacheNS } from "../../cache";
import { Errors } from "../../http";
import { logger } from "../../logger";
import type { EventStatus, Prisma } from "@/generated/prisma/client";
import { slugify, utcToZonedLocal, zonedLocalToUtc } from "@/lib/format";
import { isInPlay, isOngoing } from "@/lib/status";
import type { EventInput } from "../../validation";
import { audit } from "../audit";
import { notifyEvent } from "../notifications";
import { isOfficialPlatformUrl, platformById } from "@/lib/official-platforms";

type Actor = { id: string; ip?: string | null };

export const adminEventInclude = {
  sport: true,
  competition: true,
  image: true,
  participants: { include: { team: true, athlete: true }, orderBy: [{ side: "asc" }, { order: "asc" }] },
  streams: { include: { source: { select: { id: true, name: true, providerName: true, kind: true, health: true, isEnabled: true } } }, orderBy: { priority: "asc" } },
  watchLinks: { orderBy: { sortOrder: "asc" } },
} satisfies Prisma.EventInclude;

export type AdminEvent = Prisma.EventGetPayload<{ include: typeof adminEventInclude }>;

/** Form-friendly representation (local date/time in the event's own time zone). */
export function toAdminEventDTO(e: AdminEvent) {
  const local = utcToZonedLocal(e.startsAt, e.timezone);
  return {
    id: e.id,
    slug: e.slug,
    title: e.title,
    description: e.description,
    sportId: e.sportId,
    sport: { slug: e.sport.slug, names: e.sport.names },
    competitionId: e.competitionId,
    competition: e.competition ? { id: e.competition.id, name: e.competition.name } : null,
    imageId: e.imageId,
    imageUrl: e.image?.url ?? null,
    startsAt: e.startsAt.toISOString(),
    endsAt: e.endsAt?.toISOString() ?? null,
    startDate: local.slice(0, 10),
    startTime: local.slice(11, 16),
    timezone: e.timezone,
    durationMinutes: e.endsAt ? Math.round((e.endsAt.getTime() - e.startsAt.getTime()) / 60000) : null,
    venue: e.venue,
    round: e.round,
    status: e.status,
    autoStatus: e.autoStatus,
    isPublished: e.isPublished,
    publishedAt: e.publishedAt?.toISOString() ?? null,
    isFeatured: e.isFeatured,
    featuredOrder: e.featuredOrder,
    viewCount: e.viewCount,
    deletedAt: e.deletedAt?.toISOString() ?? null,
    createdAt: e.createdAt.toISOString(),
    updatedAt: e.updatedAt.toISOString(),
    participants: e.participants.map((p) => ({
      id: p.id,
      side: p.side,
      order: p.order,
      teamId: p.teamId,
      athleteId: p.athleteId,
      displayName: p.displayName,
      score: p.score,
      name: p.team?.name ?? p.athlete?.name ?? p.displayName ?? "",
    })),
    streams: e.streams.map((s) => ({ id: s.id, sourceId: s.sourceId, priority: s.priority, label: s.label, source: s.source })),
    watchLinks: e.watchLinks.map((w) => ({ platform: w.platform, url: w.url })),
  };
}

/** Only rights holders' own platforms, on their own hosts; one link per platform. */
function validateWatchLinks(links: EventInput["watchLinks"]) {
  const seen = new Set<string>();
  links.forEach((l, i) => {
    const platform = platformById(l.platform);
    if (!platform) throw Errors.unprocessable("Unknown official platform", [{ path: `watchLinks.${i}.platform`, message: "unknown platform" }]);
    if (!isOfficialPlatformUrl(platform, l.url)) throw Errors.unprocessable(`The link must be an https URL on ${platform.name}'s own site (${platform.hosts.join(", ")})`, [{ path: `watchLinks.${i}.url`, message: "not an official URL" }]);
    if (seen.has(l.platform)) throw Errors.unprocessable("Each platform can only be linked once per event");
    seen.add(l.platform);
  });
}

const watchLinkRows = (links: EventInput["watchLinks"]) => links.map((l, i) => ({ platform: l.platform, url: l.url, sortOrder: i }));

async function uniqueSlug(base: string, excludeId?: string) {
  const root = slugify(base) || "event";
  let candidate = root;
  for (let i = 2; i < 200; i++) {
    const clash = await prisma.event.findFirst({ where: { slug: candidate, ...(excludeId ? { id: { not: excludeId } } : {}) }, select: { id: true } });
    if (!clash) return candidate;
    candidate = `${root}-${i}`;
  }
  return `${root}-${Date.now()}`;
}

async function validateRefs(input: EventInput) {
  const sport = await prisma.sportCategory.findUnique({ where: { id: input.sportId } });
  if (!sport) throw Errors.unprocessable("Unknown sport category", [{ path: "sportId", message: "not found" }]);
  if (input.competitionId) {
    const c = await prisma.competition.findUnique({ where: { id: input.competitionId } });
    if (!c) throw Errors.unprocessable("Unknown competition", [{ path: "competitionId", message: "not found" }]);
  }
  if (input.imageId && !(await prisma.mediaAsset.count({ where: { id: input.imageId } }))) throw Errors.unprocessable("Unknown image");
  const sourceIds = input.streams.map((s) => s.sourceId);
  if (new Set(sourceIds).size !== sourceIds.length) throw Errors.unprocessable("A source can only be assigned once per event");
  if (sourceIds.length) {
    const found = await prisma.streamSource.count({ where: { id: { in: sourceIds } } });
    if (found !== sourceIds.length) throw Errors.unprocessable("Unknown stream source");
  }
  const sideOrders = input.participants.map((p) => `${p.side}:${p.order}`);
  if (new Set(sideOrders).size !== sideOrders.length) throw Errors.unprocessable("Participants must have a unique side/order");
  validateWatchLinks(input.watchLinks);
}

function eventData(input: EventInput) {
  const startsAt = zonedLocalToUtc(`${input.startDate}T${input.startTime}`, input.timezone);
  const endsAt = input.durationMinutes ? new Date(startsAt.getTime() + input.durationMinutes * 60_000) : null;
  return {
    title: input.title,
    description: input.description ?? null,
    sportId: input.sportId,
    competitionId: input.competitionId ?? null,
    imageId: input.imageId ?? null,
    startsAt,
    endsAt,
    timezone: input.timezone,
    venue: input.venue ?? null,
    round: input.round ?? null,
    autoStatus: input.autoStatus,
    isFeatured: input.isFeatured,
    featuredOrder: input.featuredOrder,
  };
}

export async function createEvent(input: EventInput, actor: Actor) {
  await validateRefs(input);
  const slug = await uniqueSlug(input.slug ?? input.title);
  const event = await prisma.event.create({
    data: {
      ...eventData(input),
      slug,
      status: input.status,
      isPublished: input.isPublished,
      publishedAt: input.isPublished ? new Date() : null,
      createdById: actor.id,
      updatedById: actor.id,
      participants: { create: input.participants.map((p) => ({ side: p.side, order: p.order, teamId: p.teamId ?? null, athleteId: p.athleteId ?? null, displayName: p.displayName ?? null, score: p.score ?? null })) },
      streams: { create: input.streams.map((s) => ({ sourceId: s.sourceId, priority: s.priority, label: s.label ?? null })) },
      watchLinks: { create: watchLinkRows(input.watchLinks) },
    },
    include: adminEventInclude,
  });
  await invalidate(CacheNS.events, CacheNS.categories);
  await audit({ actorId: actor.id, action: "event.create", entityType: "Event", entityId: event.id, summary: event.title, ip: actor.ip });
  if (event.isPublished) await safeNotify(event.id, isInPlay(event.status) ? "LIVE" : "PUBLISHED");
  return event;
}

export async function updateEvent(id: string, input: EventInput, actor: Actor) {
  const before = await prisma.event.findFirst({ where: { id, deletedAt: null } });
  if (!before) throw Errors.notFound("Event not found");
  await validateRefs(input);
  const slug = input.slug && input.slug !== before.slug ? await uniqueSlug(input.slug, id) : before.slug;
  const data = eventData(input);

  const event = await prisma.$transaction(async (tx) => {
    await tx.eventParticipant.deleteMany({ where: { eventId: id } });
    await tx.eventStream.deleteMany({ where: { eventId: id } });
    await tx.eventWatchLink.deleteMany({ where: { eventId: id } });
    return tx.event.update({
      where: { id },
      data: {
        ...data,
        slug,
        status: input.status,
        isPublished: input.isPublished,
        publishedAt: input.isPublished ? (before.publishedAt ?? new Date()) : before.publishedAt,
        updatedById: actor.id,
        participants: { create: input.participants.map((p) => ({ side: p.side, order: p.order, teamId: p.teamId ?? null, athleteId: p.athleteId ?? null, displayName: p.displayName ?? null, score: p.score ?? null })) },
        streams: { create: input.streams.map((s) => ({ sourceId: s.sourceId, priority: s.priority, label: s.label ?? null })) },
        watchLinks: { create: watchLinkRows(input.watchLinks) },
      },
      include: adminEventInclude,
    });
  });
  await invalidate(CacheNS.events, CacheNS.categories);
  await audit({ actorId: actor.id, action: "event.update", entityType: "Event", entityId: id, summary: event.title, ip: actor.ip });

  if (event.isPublished) {
    if (!before.isPublished) await safeNotify(id, isInPlay(event.status) ? "LIVE" : "PUBLISHED");
    else if (before.status !== event.status) await notifyForStatus(id, before.status, event.status);
    else if (before.startsAt.getTime() !== event.startsAt.getTime()) await safeNotify(id, "STATUS_CHANGED");
  }
  return event;
}

async function safeNotify(eventId: string, notice: Parameters<typeof notifyEvent>[1]) {
  try {
    await notifyEvent(eventId, notice);
  } catch (err) {
    logger.error({ err, eventId, notice }, "event notification fan-out failed");
  }
}

async function notifyForStatus(eventId: string, before: EventStatus, status: EventStatus) {
  if (status === "LIVE" && !isOngoing(before)) await safeNotify(eventId, "LIVE");
  else if (status === "CANCELLED" || status === "POSTPONED" || status === "SUSPENDED") await safeNotify(eventId, "STATUS_CHANGED");
}

const ALLOWED_TRANSITIONS: Record<EventStatus, EventStatus[]> = {
  SCHEDULED: ["LIVE", "CANCELLED", "POSTPONED", "FINISHED"],
  POSTPONED: ["SCHEDULED", "CANCELLED", "LIVE"],
  LIVE: ["HALF_TIME", "SUSPENDED", "FINISHED", "CANCELLED", "SCHEDULED"],
  HALF_TIME: ["LIVE", "SUSPENDED", "FINISHED", "CANCELLED"],
  SUSPENDED: ["LIVE", "HALF_TIME", "FINISHED", "POSTPONED", "CANCELLED"],
  FINISHED: ["LIVE", "SCHEDULED"],
  CANCELLED: ["SCHEDULED"],
};

export async function setEventStatus(id: string, status: EventStatus, actor: Actor | null) {
  const before = await prisma.event.findFirst({ where: { id, deletedAt: null } });
  if (!before) throw Errors.notFound("Event not found");
  if (before.status === status) return before;
  if (!ALLOWED_TRANSITIONS[before.status].includes(status)) throw Errors.unprocessable(`Cannot change status from ${before.status} to ${status}`);
  const event = await prisma.event.update({
    where: { id },
    data: {
      status,
      updatedById: actor?.id ?? before.updatedById,
      // a manual change disables automation so the worker does not override the admin
      ...(actor ? { autoStatus: false } : {}),
      ...(status === "FINISHED" && !before.endsAt ? { endsAt: new Date() } : {}),
    },
  });
  await invalidate(CacheNS.events, CacheNS.categories);
  await audit({ actorId: actor?.id ?? null, action: `event.status.${status.toLowerCase()}`, entityType: "Event", entityId: id, summary: `${before.status} → ${status}`, ip: actor?.ip });
  if (event.isPublished) await notifyForStatus(id, before.status, status);
  return event;
}

export async function setEventPublished(id: string, published: boolean, actor: Actor) {
  const before = await prisma.event.findFirst({ where: { id, deletedAt: null } });
  if (!before) throw Errors.notFound("Event not found");
  const event = await prisma.event.update({
    where: { id },
    data: { isPublished: published, publishedAt: published ? (before.publishedAt ?? new Date()) : before.publishedAt, updatedById: actor.id },
  });
  await invalidate(CacheNS.events, CacheNS.categories);
  await audit({ actorId: actor.id, action: published ? "event.publish" : "event.unpublish", entityType: "Event", entityId: id, summary: event.title, ip: actor.ip });
  if (published && !before.isPublished && (event.status === "SCHEDULED" || isInPlay(event.status))) await safeNotify(id, isInPlay(event.status) ? "LIVE" : "PUBLISHED");
  return event;
}

/** Archive (soft delete). The event disappears from every public surface; history is kept. */
export async function archiveEvent(id: string, actor: Actor) {
  const event = await prisma.event.findFirst({ where: { id, deletedAt: null } });
  if (!event) throw Errors.notFound("Event not found");
  await prisma.event.update({ where: { id }, data: { deletedAt: new Date(), isPublished: false, isFeatured: false, updatedById: actor.id } });
  await invalidate(CacheNS.events, CacheNS.categories);
  await audit({ actorId: actor.id, action: "event.archive", entityType: "Event", entityId: id, summary: event.title, ip: actor.ip });
}

export async function restoreEvent(id: string, actor: Actor) {
  const event = await prisma.event.findFirst({ where: { id, deletedAt: { not: null } } });
  if (!event) throw Errors.notFound("Archived event not found");
  await prisma.event.update({ where: { id }, data: { deletedAt: null, updatedById: actor.id } });
  await invalidate(CacheNS.events);
  await audit({ actorId: actor.id, action: "event.restore", entityType: "Event", entityId: id, summary: event.title, ip: actor.ip });
}

/** Permanent deletion (super admin only, enforced by the route). */
export async function purgeEvent(id: string, actor: Actor) {
  const event = await prisma.event.findUnique({ where: { id } });
  if (!event) throw Errors.notFound("Event not found");
  await prisma.event.delete({ where: { id } });
  await invalidate(CacheNS.events, CacheNS.categories);
  await audit({ actorId: actor.id, action: "event.purge", entityType: "Event", entityId: id, summary: event.title, ip: actor.ip });
}

export async function listAdminEvents(q: { q?: string; status?: EventStatus; sport?: string; published?: "true" | "false"; archived?: "true" | "false"; page: number; pageSize: number }) {
  const where: Prisma.EventWhereInput = {
    deletedAt: q.archived === "true" ? { not: null } : null,
    ...(q.status ? { status: q.status } : {}),
    ...(q.sport ? { sport: { slug: q.sport } } : {}),
    ...(q.published ? { isPublished: q.published === "true" } : {}),
    ...(q.q ? { OR: [{ title: { contains: q.q, mode: "insensitive" } }, { slug: { contains: q.q, mode: "insensitive" } }] } : {}),
  };
  const [rows, total] = await prisma.$transaction([
    prisma.event.findMany({ where, include: adminEventInclude, orderBy: [{ startsAt: "desc" }], skip: (q.page - 1) * q.pageSize, take: q.pageSize }),
    prisma.event.count({ where }),
  ]);
  return { items: rows.map(toAdminEventDTO), total };
}

export async function getAdminEvent(id: string) {
  const e = await prisma.event.findUnique({ where: { id }, include: adminEventInclude });
  if (!e) throw Errors.notFound("Event not found");
  return toAdminEventDTO(e);
}
