import { prisma } from "../db";
import { cached, CacheNS } from "../cache";
import type { Prisma } from "@/generated/prisma/client";
import { pickLocalized, type Locale } from "@/lib/i18n/config";
import { addDays, dayKey, startOfDayInTz } from "@/lib/format";
import type { EventCardDTO, EventDetailDTO, EventStatus, ParticipantDTO, SourceSummaryDTO } from "@/lib/types";
import { getSetting } from "./settings";
import { dataProvider } from "../providers/data/registry";
import { resolveEntityImage } from "../assets/registry";
import { IN_PLAY_STATUSES, isInPlay, ONGOING_STATUSES, OPEN_STATUSES } from "@/lib/status";
import { resolveWatchLinks } from "@/lib/official-platforms";

/** Public visibility: published and not archived. */
export const PUBLIC_EVENT_WHERE = { isPublished: true, deletedAt: null } satisfies Prisma.EventWhereInput;

export function validLicenseWhere(now = new Date()): Prisma.ContentLicenseWhereInput {
  return { validFrom: { lte: now }, OR: [{ validUntil: null }, { validUntil: { gte: now } }] };
}

export const eventCardInclude = {
  sport: true,
  competition: { include: { logo: true } },
  image: true,
  participants: { include: { team: { include: { logo: true } }, athlete: { include: { photo: true } } }, orderBy: [{ side: "asc" }, { order: "asc" }] },
  streams: {
    select: {
      source: {
        select: { isEnabled: true, health: true, licenses: { select: { validFrom: true, validUntil: true } } },
      },
    },
  },
  watchLinks: { select: { platform: true, url: true }, orderBy: { sortOrder: "asc" } },
} satisfies Prisma.EventInclude;

export type EventWithCard = Prisma.EventGetPayload<{ include: typeof eventCardInclude }>;

function isLicensedNow(licenses: { validFrom: Date; validUntil: Date | null }[], now = Date.now()) {
  return licenses.some((l) => l.validFrom.getTime() <= now && (!l.validUntil || l.validUntil.getTime() >= now));
}

export function toParticipantDTO(p: EventWithCard["participants"][number]): ParticipantDTO {
  return {
    side: p.side,
    name: p.team?.name ?? p.athlete?.name ?? p.displayName ?? "—",
    shortName: p.team?.shortName ?? null,
    // central registry rule (upload → provider's official mark → placeholder); same everywhere
    logoUrl: p.team ? resolveEntityImage({ ...p.team, upload: p.team.logo }).url : p.athlete ? resolveEntityImage({ ...p.athlete, upload: p.athlete.photo }).url : null,
    score: p.score,
    teamId: p.teamId,
    athleteId: p.athleteId,
    country: p.team?.country ?? p.athlete?.country ?? null,
  };
}

export function toEventCard(e: EventWithCard, locale: Locale): EventCardDTO {
  // Watch needs an enabled, currently licensed source whose last health check did not fail.
  // YouTube sources with a Data API key are OFFLINE until the broadcast is actually live.
  const licensed = e.streams.filter((s) => s.source.isEnabled && isLicensedNow(s.source.licenses));
  const hasStream = licensed.some((s) => s.source.health === "ONLINE" || s.source.health === "DEGRADED");
  return {
    id: e.id,
    slug: e.slug,
    title: e.title,
    status: e.status as EventStatus,
    statusDetail: e.status === "LIVE" ? e.statusDetail : null, // HALF_TIME / SUSPENDED speak for themselves
    startsAt: e.startsAt.toISOString(),
    endsAt: e.endsAt?.toISOString() ?? null,
    timezone: e.timezone,
    sport: { id: e.sport.id, slug: e.sport.slug, name: pickLocalized(e.sport.names, locale), icon: e.sport.icon, accent: e.sport.accent },
    competition: e.competition
      ? { id: e.competition.id, slug: e.competition.slug, name: e.competition.name, shortName: e.competition.shortName, logoUrl: resolveEntityImage({ ...e.competition, upload: e.competition.logo }).url }
      : null,
    imageUrl: e.image?.url ?? null,
    participants: e.participants.map(toParticipantDTO),
    isFeatured: e.isFeatured,
    viewCount: e.viewCount,
    hasStream,
    // AVAILABLE: in play with a verified playable source · WAITING: authorized source linked, event or
    // broadcast not live yet · PENDING: source linked but no active licence/credentials · NONE: no source
    video: hasStream && isInPlay(e.status) ? "AVAILABLE" : licensed.length ? "WAITING" : e.streams.length ? "PENDING" : "NONE",
    liveData: Boolean(e.externalProvider),
    officialWatch: resolveWatchLinks(e.sport.slug, e.watchLinks ?? []),
  };
}

export type EventListQuery = {
  sport?: string;
  competition?: string;
  status?: EventStatus | EventStatus[];
  from?: Date;
  to?: Date;
  q?: string;
  sort?: "startTime" | "popularity";
  featured?: boolean;
  page?: number;
  pageSize?: number;
};

export function buildEventWhere(q: EventListQuery): Prisma.EventWhereInput {
  const where: Prisma.EventWhereInput = { ...PUBLIC_EVENT_WHERE };
  if (q.sport) where.sport = { slug: q.sport };
  if (q.competition) where.competition = { slug: q.competition };
  if (q.status) where.status = Array.isArray(q.status) ? { in: q.status } : q.status;
  if (q.featured) where.isFeatured = true;
  if (q.from || q.to) where.startsAt = { ...(q.from ? { gte: q.from } : {}), ...(q.to ? { lt: q.to } : {}) };
  if (q.q && q.q.trim().length >= 2) {
    const term = q.q.trim();
    where.OR = [
      { title: { contains: term, mode: "insensitive" } },
      { competition: { name: { contains: term, mode: "insensitive" } } },
      { participants: { some: { team: { name: { contains: term, mode: "insensitive" } } } } },
      { participants: { some: { athlete: { name: { contains: term, mode: "insensitive" } } } } },
      { participants: { some: { displayName: { contains: term, mode: "insensitive" } } } },
    ];
  }
  return where;
}

export async function listEvents(q: EventListQuery, locale: Locale) {
  const page = q.page ?? 1;
  const pageSize = q.pageSize ?? 20;
  const where = buildEventWhere(q);
  const orderBy: Prisma.EventOrderByWithRelationInput[] =
    q.sort === "popularity" ? [{ viewCount: "desc" }, { startsAt: "asc" }] : [{ startsAt: "asc" }, { id: "asc" }];
  const [rows, total] = await prisma.$transaction([
    prisma.event.findMany({ where, include: eventCardInclude, orderBy, skip: (page - 1) * pageSize, take: pageSize }),
    prisma.event.count({ where }),
  ]);
  return { items: rows.map((e) => toEventCard(e, locale)), total, page, pageSize };
}

export function liveEvents(locale: Locale, sport?: string) {
  return cached(CacheNS.events, `live:${locale}:${sport ?? "*"}`, 15, async () => {
    const rows = await prisma.event.findMany({
      where: { ...PUBLIC_EVENT_WHERE, status: { in: [...IN_PLAY_STATUSES] }, ...(sport ? { sport: { slug: sport } } : {}) },
      include: eventCardInclude,
      orderBy: [{ isFeatured: "desc" }, { viewCount: "desc" }, { startsAt: "asc" }],
      take: 100,
    });
    return rows.map((e) => toEventCard(e, locale));
  });
}

export function upcomingEvents(locale: Locale, opts: { sport?: string; limit?: number } = {}) {
  const limit = opts.limit ?? 24;
  return cached(CacheNS.events, `upcoming:${locale}:${opts.sport ?? "*"}:${limit}`, 30, async () => {
    const rows = await prisma.event.findMany({
      where: {
        ...PUBLIC_EVENT_WHERE,
        status: { in: ["SCHEDULED", "POSTPONED"] },
        startsAt: { gte: new Date(Date.now() - 6 * 60 * 60 * 1000) },
        ...(opts.sport ? { sport: { slug: opts.sport } } : {}),
      },
      include: eventCardInclude,
      orderBy: [{ startsAt: "asc" }],
      take: limit,
    });
    return rows.map((e) => toEventCard(e, locale));
  });
}

export function featuredEvents(locale: Locale, limit = 6) {
  return cached(CacheNS.events, `featured:${locale}:${limit}`, 30, async () => {
    const rows = await prisma.event.findMany({
      where: { ...PUBLIC_EVENT_WHERE, isFeatured: true, status: { in: [...OPEN_STATUSES] } },
      include: eventCardInclude,
      orderBy: [{ featuredOrder: "asc" }, { startsAt: "asc" }],
      take: limit,
    });
    return rows.map((e) => toEventCard(e, locale));
  });
}

/** Events of a local calendar day range [fromDay, toDay) in the viewer's time zone. */
export async function eventsForDays(locale: Locale, timeZone: string, fromDay: string, days: number, filters: { sport?: string; competition?: string } = {}) {
  const from = startOfDayInTz(fromDay, timeZone);
  const to = startOfDayInTz(addDays(fromDay, days), timeZone);
  const rows = await prisma.event.findMany({
    where: buildEventWhere({ ...filters, from, to }),
    include: eventCardInclude,
    orderBy: [{ startsAt: "asc" }],
    take: 500,
  });
  return rows.map((e) => toEventCard(e, locale));
}

export function todayKey(timeZone: string) {
  return dayKey(new Date(), timeZone);
}

export async function getEventDetail(idOrSlug: string, locale: Locale, opts: { includeUnpublished?: boolean } = {}): Promise<EventDetailDTO | null> {
  const now = new Date();
  const e = await prisma.event.findFirst({
    where: {
      OR: [{ slug: idOrSlug }, { id: idOrSlug }],
      ...(opts.includeUnpublished ? { deletedAt: null } : PUBLIC_EVENT_WHERE),
    },
    include: {
      ...eventCardInclude,
      streams: {
        orderBy: { priority: "asc" },
        include: { source: { include: { licenses: { where: validLicenseWhere(now) } } } },
      },
    },
  });
  if (!e) return null;
  const card = toEventCard(
    { ...e, streams: e.streams.map((s) => ({ source: { isEnabled: s.source.isEnabled, health: s.source.health, licenses: s.source.licenses } })) },
    locale,
  );
  const playable = (h: string) => (h === "ONLINE" || h === "DEGRADED" ? 0 : 1);
  const sources: SourceSummaryDTO[] = e.streams
    .filter((s) => s.source.isEnabled && s.source.licenses.length > 0)
    // verified sources first; the player fails over in this order
    .sort((a, b) => playable(a.source.health) - playable(b.source.health) || a.priority - b.priority)
    .map((s) => ({
      id: s.id,
      label: s.label ?? s.source.name,
      providerName: s.source.providerName,
      priority: s.priority,
      health: s.source.health,
    }));
  return { ...card, description: e.description, venue: e.venue, round: e.round, sources, dataAttribution: e.externalProvider ? (dataProvider(e.externalProvider)?.info.attribution ?? null) : null };
}

export async function relatedEvents(event: { id: string; sport: { id: string }; competition: { id: string } | null }, locale: Locale, limit = 6) {
  const rows = await prisma.event.findMany({
    where: {
      ...PUBLIC_EVENT_WHERE,
      id: { not: event.id },
      status: { in: ["SCHEDULED", ...ONGOING_STATUSES] },
      OR: [{ sportId: event.sport.id }, ...(event.competition ? [{ competitionId: event.competition.id }] : [])],
    },
    include: eventCardInclude,
    // enum order is SCHEDULED < LIVE < HALF_TIME < SUSPENDED, so desc lists started events first
    orderBy: [{ status: "desc" }, { startsAt: "asc" }],
    take: limit,
  });
  return rows.map((e) => toEventCard(e, locale));
}

export type HeroSetting = { eventId?: string | null; mode?: "auto" | "event" };

/** Homepage hero: admin-pinned event, else featured live, else any live, else next featured, else next upcoming. */
export async function heroEvent(locale: Locale): Promise<EventCardDTO | null> {
  return cached(CacheNS.events, `hero:${locale}`, 15, async () => {
    const setting = await getSetting<HeroSetting>("home.hero", { mode: "auto" });
    if (setting.mode === "event" && setting.eventId) {
      const pinned = await prisma.event.findFirst({ where: { id: setting.eventId, ...PUBLIC_EVENT_WHERE }, include: eventCardInclude });
      if (pinned && pinned.status !== "FINISHED" && pinned.status !== "CANCELLED") return toEventCard(pinned, locale);
    }
    const candidates: Prisma.EventWhereInput[] = [
      { status: { in: [...IN_PLAY_STATUSES] }, isFeatured: true },
      { status: { in: [...IN_PLAY_STATUSES] } },
      { status: "SCHEDULED", isFeatured: true, startsAt: { gte: new Date() } },
      { status: "SCHEDULED", startsAt: { gte: new Date() } },
    ];
    for (const c of candidates) {
      const e = await prisma.event.findFirst({
        where: { ...PUBLIC_EVENT_WHERE, ...c },
        include: eventCardInclude,
        orderBy: [{ featuredOrder: "asc" }, { viewCount: "desc" }, { startsAt: "asc" }],
      });
      if (e) return toEventCard(e, locale);
    }
    return null;
  });
}
