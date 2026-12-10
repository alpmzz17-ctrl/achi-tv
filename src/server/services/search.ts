import { prisma } from "../db";
import { pickLocalized, type Locale } from "@/lib/i18n/config";
import type { SearchResultsDTO } from "@/lib/types";
import { buildEventWhere, eventCardInclude, toEventCard } from "./events";
import { OPEN_STATUSES } from "@/lib/status";
import { resolveEntityImage } from "../assets/registry";

/** Global search across events, teams, athletes, competitions and sports. */
export async function globalSearch(term: string, locale: Locale, limit = 8): Promise<SearchResultsDTO> {
  const q = term.trim().slice(0, 100);
  if (q.length < 2) return { events: [], teams: [], athletes: [], competitions: [], sports: [] };
  const contains = { contains: q, mode: "insensitive" as const };

  const [events, teams, athletes, competitions, sports] = await Promise.all([
    prisma.event.findMany({
      where: { ...buildEventWhere({ q }), status: { in: [...OPEN_STATUSES, "FINISHED"] } },
      include: eventCardInclude,
      // live first (enum order SCHEDULED < LIVE), then soonest
      orderBy: [{ status: "desc" }, { startsAt: "asc" }],
      take: limit,
    }),
    prisma.team.findMany({ where: { OR: [{ name: contains }, { shortName: contains }] }, include: { sport: true, logo: true }, take: limit, orderBy: { name: "asc" } }),
    prisma.athlete.findMany({ where: { name: contains }, include: { sport: true, photo: true }, take: limit, orderBy: { name: "asc" } }),
    prisma.competition.findMany({ where: { isActive: true, OR: [{ name: contains }, { shortName: contains }] }, include: { sport: true, logo: true }, take: limit, orderBy: { name: "asc" } }),
    prisma.sportCategory.findMany({ where: { isActive: true }, orderBy: { sortOrder: "asc" } }),
  ]);

  const lower = q.toLocaleLowerCase();
  return {
    events: events.map((e) => toEventCard(e, locale)),
    // same resolver as event cards, so a club shows the same crest in search and on its matches
    teams: teams.map((t) => ({ id: t.id, slug: t.slug, name: t.name, sport: pickLocalized(t.sport.names, locale), logoUrl: resolveEntityImage({ ...t, upload: t.logo }).url })),
    athletes: athletes.map((a) => ({ id: a.id, slug: a.slug, name: a.name, sport: pickLocalized(a.sport.names, locale), photoUrl: resolveEntityImage({ ...a, upload: a.photo }).url })),
    competitions: competitions.map((c) => ({ id: c.id, slug: c.slug, name: c.name, sport: pickLocalized(c.sport.names, locale), logoUrl: resolveEntityImage({ ...c, upload: c.logo }).url })),
    sports: sports
      .filter((s) => {
        const names = Object.values((s.names ?? {}) as Record<string, string>);
        return s.slug.includes(lower) || names.some((n) => n.toLocaleLowerCase().includes(lower));
      })
      .map((s) => ({ id: s.id, slug: s.slug, name: pickLocalized(s.names, locale), icon: s.icon, accent: s.accent })),
  };
}
