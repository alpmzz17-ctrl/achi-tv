import { prisma } from "@/server/db";
import { env } from "@/server/env";
import { logger } from "@/server/logger";
import { invalidate, CacheNS } from "@/server/cache";
import { Errors } from "@/server/http";
import { notifyEvent } from "@/server/services/notifications";
import { slugify } from "@/lib/format";
import { isOngoing, ONGOING_STATUSES } from "@/lib/status";
import type { DataFeed, EventStatus, Prisma } from "@/generated/prisma/client";
import { isBlockedImage } from "@/server/assets/sync";
import { dataProvider } from "./registry";
import { EXPECTED_MINUTES } from "./status";
import { ProviderError, type FixtureSide, type NormalizedFixture, type SportSlug } from "./types";

export type SyncSummary = { feedId: string; ok: boolean; fetched: number; created: number; updated: number; requests: number; warnings: string[]; error: string | null; skipped?: string };

type Ctx = { provider: string; sportId: string; sportSlug: SportSlug; feed: DataFeed; now: Date };

async function uniqueSlug(base: string, exists: (slug: string) => Promise<boolean>, suffix: string) {
  const root = (slugify(base) || "item").slice(0, 80);
  if (!(await exists(root))) return root;
  const withSuffix = `${root}-${slugify(suffix)}`.slice(0, 100);
  if (!(await exists(withSuffix))) return withSuffix;
  return `${withSuffix}-${Date.now().toString(36)}`;
}

async function upsertCompetition(ctx: Ctx, c: NormalizedFixture["competition"]) {
  if (ctx.feed.competitionId) return ctx.feed.competitionId;
  const where = { externalProvider_externalId: { externalProvider: ctx.provider, externalId: c.externalId } };
  const existing = await prisma.competition.findUnique({ where, select: { id: true } });
  if (existing) {
    // an image an administrator blocked in the asset registry is never re-imported
    const logo = c.logoUrl && !(await isBlockedImage("COMPETITION_LOGO", existing.id, c.logoUrl)) ? c.logoUrl : undefined;
    await prisma.competition.update({ where: { id: existing.id }, data: { externalLogoUrl: logo, season: c.season ?? undefined } });
    return existing.id;
  }
  const slug = await uniqueSlug(c.name, async (s) => Boolean(await prisma.competition.findUnique({ where: { slug: s }, select: { id: true } })), `${ctx.provider}-${c.externalId}`);
  const created = await prisma.competition.create({
    data: { slug, name: c.name, shortName: c.shortName ?? null, country: c.country ?? null, season: c.season ?? null, sportId: ctx.sportId, externalProvider: ctx.provider, externalId: c.externalId, externalLogoUrl: c.logoUrl ?? null },
  });
  return created.id;
}

async function upsertTeam(ctx: Ctx, t: FixtureSide) {
  const where = { externalProvider_externalId: { externalProvider: ctx.provider, externalId: t.externalId } };
  const existing = await prisma.team.findUnique({ where, select: { id: true, externalLogoUrl: true } });
  if (existing) {
    if (t.logoUrl && t.logoUrl !== existing.externalLogoUrl && !(await isBlockedImage("TEAM_CREST", existing.id, t.logoUrl))) await prisma.team.update({ where: { id: existing.id }, data: { externalLogoUrl: t.logoUrl } });
    return existing.id;
  }
  const slug = await uniqueSlug(t.name, async (s) => Boolean(await prisma.team.findUnique({ where: { slug: s }, select: { id: true } })), `${ctx.provider}-${t.externalId}`);
  return (
    await prisma.team.create({
      data: { slug, name: t.name, shortName: t.shortName ?? null, country: t.country ?? null, sportId: ctx.sportId, externalProvider: ctx.provider, externalId: t.externalId, externalLogoUrl: t.logoUrl ?? null },
    })
  ).id;
}

async function upsertAthlete(ctx: Ctx, a: FixtureSide) {
  const where = { externalProvider_externalId: { externalProvider: ctx.provider, externalId: a.externalId } };
  const existing = await prisma.athlete.findUnique({ where, select: { id: true, externalLogoUrl: true } });
  if (existing) {
    if (a.logoUrl && a.logoUrl !== existing.externalLogoUrl && !(await isBlockedImage("ATHLETE_PHOTO", existing.id, a.logoUrl))) await prisma.athlete.update({ where: { id: existing.id }, data: { externalLogoUrl: a.logoUrl } });
    return existing.id;
  }
  const slug = await uniqueSlug(a.name, async (s) => Boolean(await prisma.athlete.findUnique({ where: { slug: s }, select: { id: true } })), `${ctx.provider}-${a.externalId}`);
  return (
    await prisma.athlete.create({
      data: { slug, name: a.name, country: a.country ?? null, sportId: ctx.sportId, externalProvider: ctx.provider, externalId: a.externalId, externalLogoUrl: a.logoUrl ?? null },
    })
  ).id;
}

async function syncParticipants(ctx: Ctx, eventId: string, f: NormalizedFixture) {
  type Row = { side: "HOME" | "AWAY" | "PARTICIPANT"; order: number; teamId: string | null; athleteId: string | null; displayName: string | null; score: string | null };
  const rows: Row[] = [];
  if (f.participantKind === "team") {
    for (const [side, p] of [["HOME", f.home], ["AWAY", f.away]] as const) {
      if (!p) continue;
      rows.push({ side, order: 0, teamId: await upsertTeam(ctx, p), athleteId: null, displayName: null, score: p.score ?? null });
    }
  } else {
    for (const [i, p] of (f.participants ?? []).entries()) {
      rows.push({ side: "PARTICIPANT", order: i, teamId: null, athleteId: await upsertAthlete(ctx, p), displayName: null, score: p.score ?? null });
    }
  }
  for (const r of rows) {
    await prisma.eventParticipant.upsert({
      where: { eventId_side_order: { eventId, side: r.side, order: r.order } },
      create: { eventId, ...r },
      update: { teamId: r.teamId, athleteId: r.athleteId, displayName: r.displayName, score: r.score },
    });
  }
  // participants that disappeared upstream (e.g. a fight removed from the card)
  const keep = rows.map((r) => `${r.side}:${r.order}`);
  const current = await prisma.eventParticipant.findMany({ where: { eventId }, select: { id: true, side: true, order: true } });
  const stale = current.filter((c) => !keep.includes(`${c.side}:${c.order}`)).map((c) => c.id);
  if (stale.length && rows.length) await prisma.eventParticipant.deleteMany({ where: { id: { in: stale } } });
}

/** The provider is the source of truth for status, except that a known kick-off is never "un-started". */
export function nextStatus(current: { status: EventStatus; autoStatus: boolean; startsAt: Date } | null, incoming: EventStatus, now: Date): EventStatus {
  if (!current) return incoming;
  if (!current.autoStatus) return current.status; // an editor set the status by hand
  if (incoming === "SCHEDULED" && (isOngoing(current.status) || current.status === "FINISHED") && current.startsAt <= now) return current.status;
  return incoming;
}

async function upsertFixture(ctx: Ctx, f: NormalizedFixture): Promise<"created" | "updated" | "skipped"> {
  const competitionId = await upsertCompetition(ctx, f.competition);
  const where = { externalProvider_externalId: { externalProvider: ctx.provider, externalId: f.externalId } };
  const existing = await prisma.event.findUnique({ where, select: { id: true, status: true, autoStatus: true, startsAt: true, isPublished: true, deletedAt: true } });
  if (existing?.deletedAt) return "skipped"; // archived by an editor: leave it alone

  const minutes = EXPECTED_MINUTES[ctx.sportSlug] ?? 150;
  const status = nextStatus(existing, f.status, ctx.now);
  const provided = {
    title: f.title.slice(0, 200),
    startsAt: f.startsAt,
    endsAt: new Date(f.startsAt.getTime() + minutes * 60_000),
    status,
    statusDetail: status === "LIVE" ? (f.statusDetail ?? null) : null,
    venue: f.venue ?? null,
    round: f.round ?? null,
    competitionId,
    dataFeedId: ctx.feed.id,
    lastSyncedAt: ctx.now,
  } satisfies Prisma.EventUncheckedUpdateInput;

  let eventId: string;
  if (existing) {
    await prisma.event.update({ where: { id: existing.id }, data: provided });
    eventId = existing.id;
  } else {
    const slug = await uniqueSlug(`${f.title} ${f.startsAt.toISOString().slice(0, 10)}`, async (s) => Boolean(await prisma.event.findUnique({ where: { slug: s }, select: { id: true } })), f.externalId);
    const created = await prisma.event.create({
      data: {
        ...provided,
        slug,
        sportId: ctx.sportId,
        timezone: env().DEFAULT_TIMEZONE,
        autoStatus: true,
        isPublished: ctx.feed.autoPublish,
        publishedAt: ctx.feed.autoPublish ? ctx.now : null,
        externalProvider: ctx.provider,
        externalId: f.externalId,
      },
    });
    eventId = created.id;
  }
  await syncParticipants(ctx, eventId, f);

  if (existing && existing.isPublished && existing.status !== status) {
    try {
      // kick-off notifies once; breaks and restarts (LIVE ⇄ HALF_TIME) are not news
      if (status === "LIVE" && !isOngoing(existing.status)) await notifyEvent(eventId, "LIVE");
      else if (status === "CANCELLED" || status === "POSTPONED" || status === "SUSPENDED") await notifyEvent(eventId, "STATUS_CHANGED");
    } catch (err) {
      logger.error({ err, eventId }, "sync notification failed");
    }
  }
  return existing ? "updated" : "created";
}

async function requestsInLast24h(provider: string, now: Date) {
  const r = await prisma.dataSyncRun.aggregate({ where: { provider, startedAt: { gte: new Date(now.getTime() - 86_400_000) } }, _sum: { requests: true } });
  return r._sum.requests ?? 0;
}

/** Fetches one feed from its provider and upserts competitions, teams/athletes, events and scores. */
export async function syncFeed(feedId: string, opts: { trigger?: "schedule" | "manual"; fetchImpl?: typeof fetch; now?: Date } = {}): Promise<SyncSummary> {
  const now = opts.now ?? new Date();
  const feed = await prisma.dataFeed.findUnique({ where: { id: feedId }, include: { sport: { select: { slug: true } } } });
  if (!feed) throw Errors.notFound("Feed not found");
  const provider = dataProvider(feed.provider);
  const base: SyncSummary = { feedId, ok: false, fetched: 0, created: 0, updated: 0, requests: 0, warnings: [], error: null };
  if (!provider) return { ...base, error: `Unknown provider "${feed.provider}"` };
  if (!provider.isConfigured()) return { ...base, skipped: provider.configurationNote(), error: provider.configurationNote() };

  const budget = provider.info.dailyRequestBudget;
  if (budget && opts.trigger !== "manual" && (await requestsInLast24h(feed.provider, now)) >= budget) {
    return { ...base, skipped: `Daily request budget (${budget}) for ${provider.info.label} reached` };
  }

  const run = await prisma.dataSyncRun.create({ data: { feedId, provider: feed.provider, trigger: opts.trigger ?? "schedule", startedAt: now } });
  const summary = { ...base };
  try {
    const result = await provider.fetchFixtures(
      { competitionRef: feed.competitionRef, season: feed.season, sport: feed.sport.slug as SportSlug, daysBack: feed.daysBack, daysAhead: feed.daysAhead },
      { fetch: opts.fetchImpl ?? fetch, now },
    );
    summary.requests = result.requests;
    summary.fetched = result.fixtures.length;
    summary.warnings = result.warnings;
    const ctx: Ctx = { provider: feed.provider, sportId: feed.sportId, sportSlug: feed.sport.slug as SportSlug, feed, now };
    for (const f of result.fixtures) {
      const r = await upsertFixture(ctx, f);
      if (r === "created") summary.created++;
      else if (r === "updated") summary.updated++;
    }
    summary.ok = true;
  } catch (err) {
    summary.error = err instanceof ProviderError ? err.message : `Sync failed: ${(err as Error).message}`.slice(0, 500);
    if (!(err instanceof ProviderError)) logger.error({ err, feedId }, "feed sync failed");
  }

  await prisma.$transaction([
    prisma.dataSyncRun.update({
      where: { id: run.id },
      data: { finishedAt: new Date(), ok: summary.ok, fetched: summary.fetched, created: summary.created, updated: summary.updated, requests: summary.requests, error: summary.error ?? (summary.warnings.join(" ").slice(0, 500) || null) },
    }),
    prisma.dataFeed.update({
      where: { id: feedId },
      data: { lastSyncAt: now, ...(summary.ok ? { lastSuccessAt: now, lastError: null } : { lastError: summary.error }) },
    }),
  ]);
  if (summary.created || summary.updated) await invalidate(CacheNS.events, CacheNS.categories);
  return summary;
}

/** Feeds whose refresh interval has elapsed (shorter interval while a match is live or about to start). */
export async function dueFeeds(now = new Date()) {
  const feeds = await prisma.dataFeed.findMany({ where: { isEnabled: true } });
  const due: DataFeed[] = [];
  for (const feed of feeds) {
    const provider = dataProvider(feed.provider);
    if (!provider?.isConfigured()) continue;
    const active = await prisma.event.count({
      where: {
        dataFeedId: feed.id,
        deletedAt: null,
        OR: [{ status: { in: [...ONGOING_STATUSES] } }, { status: "SCHEDULED", startsAt: { gte: new Date(now.getTime() - 3 * 3_600_000), lte: new Date(now.getTime() + 15 * 60_000) } }],
      },
    });
    const minutes = Math.max(active ? feed.liveIntervalMinutes : feed.syncIntervalMinutes, provider.info.minIntervalMinutes);
    if (!feed.lastSyncAt || now.getTime() - feed.lastSyncAt.getTime() >= minutes * 60_000) due.push(feed);
  }
  return due;
}

/** Worker job: syncs every due feed, one at a time (providers rate-limit per key). */
export async function runDataSync(now = new Date(), fetchImpl?: typeof fetch) {
  if (!env().DATA_SYNC_ENABLED) return { feeds: 0 };
  const feeds = await dueFeeds(now);
  let ok = 0;
  for (const f of feeds) {
    const r = await syncFeed(f.id, { trigger: "schedule", now, fetchImpl });
    if (r.ok) ok++;
    else if (r.error && !r.skipped) logger.warn({ feedId: f.id, provider: f.provider, error: r.error }, "feed sync failed");
  }
  return { feeds: feeds.length, ok };
}
