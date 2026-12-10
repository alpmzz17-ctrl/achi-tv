import { prisma } from "../db";
import { cached, CacheNS } from "../cache";
import { pickLocalized, type Locale } from "@/lib/i18n/config";
import type { SportDTO } from "@/lib/types";
import { PUBLIC_EVENT_WHERE } from "./events";
import { IN_PLAY_STATUSES } from "@/lib/status";

export function listCategories(locale: Locale, opts: { includeInactive?: boolean } = {}): Promise<SportDTO[]> {
  return cached(CacheNS.categories, `list:${locale}:${opts.includeInactive ? 1 : 0}`, 60, async () => {
    const rows = await prisma.sportCategory.findMany({
      where: opts.includeInactive ? {} : { isActive: true },
      include: { image: true },
      orderBy: [{ sortOrder: "asc" }, { slug: "asc" }],
    });
    const [live, upcoming] = await Promise.all([
      prisma.event.groupBy({ by: ["sportId"], where: { ...PUBLIC_EVENT_WHERE, status: { in: [...IN_PLAY_STATUSES] } }, _count: { _all: true } }),
      prisma.event.groupBy({ by: ["sportId"], where: { ...PUBLIC_EVENT_WHERE, status: "SCHEDULED", startsAt: { gte: new Date() } }, _count: { _all: true } }),
    ]);
    const liveMap = new Map(live.map((r) => [r.sportId, r._count._all]));
    const upMap = new Map(upcoming.map((r) => [r.sportId, r._count._all]));
    return rows.map((c) => ({
      id: c.id,
      slug: c.slug,
      name: pickLocalized(c.names, locale),
      icon: c.icon,
      accent: c.accent,
      imageUrl: c.image?.url ?? null,
      sortOrder: c.sortOrder,
      isActive: c.isActive,
      liveCount: liveMap.get(c.id) ?? 0,
      upcomingCount: upMap.get(c.id) ?? 0,
    }));
  });
}

export async function getCategory(slug: string, locale: Locale) {
  const all = await listCategories(locale);
  return all.find((c) => c.slug === slug) ?? null;
}

export async function listCompetitions(sportSlug?: string) {
  return prisma.competition.findMany({
    where: { isActive: true, ...(sportSlug ? { sport: { slug: sportSlug } } : {}) },
    select: { id: true, slug: true, name: true, shortName: true, sport: { select: { slug: true } } },
    orderBy: { name: "asc" },
  });
}
