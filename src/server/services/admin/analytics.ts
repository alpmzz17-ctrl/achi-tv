import { prisma } from "../../db";
import { IN_PLAY_STATUSES } from "@/lib/status";

/** Dashboard metrics computed from real data (no synthetic numbers). */
export async function dashboardStats() {
  const now = new Date();
  const day = new Date(now.getTime() - 24 * 60 * 60 * 1000);
  const week = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
  const month = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

  const [totalUsers, active24h, active7d, newUsers7d, liveEvents, upcomingEvents, totalViews, views24h, popular, sources, recentActivity, errors24h, telegramUsers, pendingTakedowns] =
    await Promise.all([
      prisma.user.count(),
      prisma.user.count({ where: { lastSeenAt: { gte: day } } }),
      prisma.user.count({ where: { lastSeenAt: { gte: week } } }),
      prisma.user.count({ where: { createdAt: { gte: week } } }),
      prisma.event.count({ where: { deletedAt: null, isPublished: true, status: { in: [...IN_PLAY_STATUSES] } } }),
      prisma.event.count({ where: { deletedAt: null, isPublished: true, status: "SCHEDULED", startsAt: { gte: now } } }),
      prisma.event.aggregate({ _sum: { viewCount: true }, where: { deletedAt: null } }),
      prisma.viewHistory.count({ where: { startedAt: { gte: day } } }),
      prisma.event.findMany({
        where: { deletedAt: null, viewCount: { gt: 0 } },
        orderBy: { viewCount: "desc" },
        take: 8,
        select: { id: true, title: true, slug: true, status: true, viewCount: true, startsAt: true },
      }),
      prisma.streamSource.findMany({ orderBy: [{ isEnabled: "desc" }, { name: "asc" }], select: { id: true, name: true, providerName: true, health: true, isEnabled: true, lastCheckedAt: true, lastLatencyMs: true } }),
      prisma.adminActivity.findMany({ orderBy: { createdAt: "desc" }, take: 12, include: { actor: { select: { displayName: true } } } }),
      prisma.playbackError.count({ where: { createdAt: { gte: day } } }),
      prisma.user.count({ where: { telegramId: { not: null } } }),
      prisma.takedownRequest.count({ where: { status: { in: ["RECEIVED", "IN_REVIEW"] } } }),
    ]);

  // daily views for the last 30 days (from ViewHistory)
  const daily = await prisma.$queryRaw<{ day: Date; views: bigint }[]>`
    SELECT date_trunc('day', "startedAt") AS day, count(*)::bigint AS views
    FROM "ViewHistory" WHERE "startedAt" >= ${month}
    GROUP BY 1 ORDER BY 1`;

  return {
    users: { total: totalUsers, active24h, active7d, new7d: newUsers7d, telegram: telegramUsers },
    events: { live: liveEvents, upcoming: upcomingEvents },
    views: { total: totalViews._sum.viewCount ?? 0, last24h: views24h, daily: daily.map((d) => ({ day: d.day.toISOString().slice(0, 10), views: Number(d.views) })) },
    popular: popular.map((p) => ({ ...p, startsAt: p.startsAt.toISOString() })),
    sources: sources.map((s) => ({ ...s, lastCheckedAt: s.lastCheckedAt?.toISOString() ?? null })),
    playbackErrors24h: errors24h,
    pendingTakedowns,
    recentActivity: recentActivity.map((a) => ({ id: a.id, action: a.action, summary: a.summary, entityType: a.entityType, actor: a.actor?.displayName ?? "system", createdAt: a.createdAt.toISOString() })),
  };
}

export async function activityLog(q: { page: number; pageSize: number; action?: string; entityType?: string }) {
  const where = {
    ...(q.action ? { action: { contains: q.action } } : {}),
    ...(q.entityType ? { entityType: q.entityType } : {}),
  };
  const [rows, total] = await prisma.$transaction([
    prisma.adminActivity.findMany({ where, orderBy: { createdAt: "desc" }, skip: (q.page - 1) * q.pageSize, take: q.pageSize, include: { actor: { select: { displayName: true, email: true } } } }),
    prisma.adminActivity.count({ where }),
  ]);
  return {
    items: rows.map((a) => ({
      id: a.id,
      action: a.action,
      entityType: a.entityType,
      entityId: a.entityId,
      summary: a.summary,
      metadata: a.metadata,
      ip: a.ip,
      actor: a.actor ? (a.actor.displayName ?? a.actor.email) : "system",
      createdAt: a.createdAt.toISOString(),
    })),
    total,
  };
}
