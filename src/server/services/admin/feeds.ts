import type { z } from "zod";
import { prisma } from "../../db";
import { Errors } from "../../http";
import { env } from "../../env";
import { audit } from "../audit";
import { DATA_PROVIDERS, dataProvider, PROVIDER_IDS } from "../../providers/data/registry";
import { syncFeed } from "../../providers/data/sync";
import type { dataFeedInput } from "../../validation";
import { pickLocalized } from "@/lib/i18n/config";
import { msg } from "@/lib/i18n/admin";

type Actor = { id: string; ip?: string | null };
type FeedInput = z.infer<typeof dataFeedInput>;

/** Static catalogue of video-delivery integrations (VideoStreamingProvider adapters) for the admin UI. */
export const VIDEO_PROVIDERS = [
  { kind: "HLS_PUBLIC", label: msg("Licensed HLS feed"), needs: msg("Playlist URL from the rights holder / distributor"), env: null },
  { kind: "HLS_SIGNED", label: msg("Signed HLS (CDN token auth)"), needs: msg("Playlist URL + HMAC signing secret from the CDN"), env: null },
  { kind: "HLS_PROXY", label: msg("Server-side proxy"), needs: msg("Playlist URL containing a credential that must stay hidden"), env: null },
  { kind: "MUX_SIGNED", label: msg("Mux Video"), needs: msg("Mux account, signed playback id, signing key id + private key"), env: null },
  { kind: "CLOUDFLARE_SIGNED", label: msg("Cloudflare Stream"), needs: msg("Cloudflare Stream subscription, video/live input uid, signing key id + PEM"), env: null },
  { kind: "YOUTUBE", label: msg("Official YouTube channel"), needs: msg("URL of a video / live stream published by the rights holder (embedding allowed)"), env: null },
  { kind: "EMBED", label: msg("Licensed partner player"), needs: msg("Embeddable player URL from a contracted distributor"), env: "EMBED_ALLOWED_HOSTS" },
] as const;

export async function providerOverview() {
  const since = new Date(Date.now() - 86_400_000);
  const usage = await prisma.dataSyncRun.groupBy({ by: ["provider"], where: { startedAt: { gte: since } }, _sum: { requests: true }, _count: { _all: true } });
  return {
    syncEnabled: env().DATA_SYNC_ENABLED,
    data: PROVIDER_IDS.map((id) => {
      const p = DATA_PROVIDERS[id];
      const u = usage.find((x) => x.provider === id);
      return {
        ...p.info,
        configured: p.isConfigured(),
        configurationNote: p.configurationNote(),
        presets: p.presets,
        requests24h: u?._sum.requests ?? 0,
        runs24h: u?._count._all ?? 0,
      };
    }),
    video: VIDEO_PROVIDERS.map((v) => ({ ...v, available: v.env ? env().EMBED_ALLOWED_HOSTS.length > 0 : true })),
  };
}

export async function listFeeds() {
  const feeds = await prisma.dataFeed.findMany({
    include: { sport: true, competition: { select: { id: true, name: true } }, _count: { select: { events: true } }, runs: { orderBy: { startedAt: "desc" }, take: 1 } },
    orderBy: [{ isEnabled: "desc" }, { name: "asc" }],
  });
  return feeds.map((f) => ({
    id: f.id,
    name: f.name,
    provider: f.provider,
    providerLabel: dataProvider(f.provider)?.info.label ?? f.provider,
    providerConfigured: dataProvider(f.provider)?.isConfigured() ?? false,
    competitionRef: f.competitionRef,
    season: f.season,
    sportId: f.sportId,
    sportName: pickLocalized(f.sport.names, "en"),
    competition: f.competition,
    isEnabled: f.isEnabled,
    autoPublish: f.autoPublish,
    syncIntervalMinutes: f.syncIntervalMinutes,
    liveIntervalMinutes: f.liveIntervalMinutes,
    daysBack: f.daysBack,
    daysAhead: f.daysAhead,
    lastSyncAt: f.lastSyncAt?.toISOString() ?? null,
    lastSuccessAt: f.lastSuccessAt?.toISOString() ?? null,
    lastError: f.lastError,
    eventCount: f._count.events,
    lastRun: f.runs[0]
      ? { ok: f.runs[0].ok, fetched: f.runs[0].fetched, created: f.runs[0].created, updated: f.runs[0].updated, requests: f.runs[0].requests, error: f.runs[0].error, startedAt: f.runs[0].startedAt.toISOString() }
      : null,
  }));
}

async function validate(input: FeedInput) {
  const provider = dataProvider(input.provider);
  if (!provider) throw Errors.unprocessable("Unknown provider", [{ path: "provider", message: "unknown" }]);
  const sport = await prisma.sportCategory.findUnique({ where: { id: input.sportId } });
  if (!sport) throw Errors.unprocessable("Unknown sport", [{ path: "sportId", message: "not found" }]);
  if (!provider.info.sports.includes(sport.slug as never)) {
    throw Errors.unprocessable(`${provider.info.label} does not cover ${sport.slug}`, [{ path: "sportId", message: `supported: ${provider.info.sports.join(", ")}` }]);
  }
  if (input.competitionId && !(await prisma.competition.count({ where: { id: input.competitionId } }))) throw Errors.unprocessable("Unknown competition");
  return provider;
}

function feedData(input: FeedInput, minInterval: number) {
  return {
    name: input.name,
    provider: input.provider,
    competitionRef: input.competitionRef,
    season: input.season || null,
    sportId: input.sportId,
    competitionId: input.competitionId ?? null,
    isEnabled: input.isEnabled,
    autoPublish: input.autoPublish,
    syncIntervalMinutes: Math.max(input.syncIntervalMinutes, minInterval),
    liveIntervalMinutes: Math.max(input.liveIntervalMinutes, minInterval),
    daysBack: input.daysBack,
    daysAhead: input.daysAhead,
  };
}

export async function createFeed(input: FeedInput, actor: Actor) {
  const provider = await validate(input);
  const dup = await prisma.dataFeed.findFirst({ where: { provider: input.provider, competitionRef: input.competitionRef, season: input.season || null } });
  if (dup) throw Errors.conflict("This competition is already followed from this provider");
  const feed = await prisma.dataFeed.create({ data: feedData(input, provider.info.minIntervalMinutes) });
  await audit({ actorId: actor.id, action: "feed.create", entityType: "DataFeed", entityId: feed.id, summary: `${feed.name} (${feed.provider} ${feed.competitionRef})`, ip: actor.ip });
  return feed;
}

export async function updateFeed(id: string, input: FeedInput, actor: Actor) {
  if (!(await prisma.dataFeed.count({ where: { id } }))) throw Errors.notFound("Feed not found");
  const provider = await validate(input);
  const feed = await prisma.dataFeed.update({ where: { id }, data: feedData(input, provider.info.minIntervalMinutes) });
  await audit({ actorId: actor.id, action: "feed.update", entityType: "DataFeed", entityId: id, summary: feed.name, ip: actor.ip });
  return feed;
}

/** Deleting a feed keeps the events it imported (they simply stop updating). */
export async function deleteFeed(id: string, actor: Actor) {
  const feed = await prisma.dataFeed.findUnique({ where: { id } });
  if (!feed) throw Errors.notFound("Feed not found");
  await prisma.dataFeed.delete({ where: { id } });
  await audit({ actorId: actor.id, action: "feed.delete", entityType: "DataFeed", entityId: id, summary: feed.name, ip: actor.ip });
}

export async function runFeedNow(id: string, actor: Actor) {
  const r = await syncFeed(id, { trigger: "manual" });
  await audit({
    actorId: actor.id,
    action: "feed.sync",
    entityType: "DataFeed",
    entityId: id,
    summary: r.ok ? `ok: ${r.fetched} fetched, ${r.created} new, ${r.updated} updated` : `failed: ${r.error ?? r.skipped ?? "unknown"}`.slice(0, 300),
    ip: actor.ip,
  });
  return r;
}

export async function feedRuns(id: string) {
  const runs = await prisma.dataSyncRun.findMany({ where: { feedId: id }, orderBy: { startedAt: "desc" }, take: 30 });
  return runs.map((r) => ({ ...r, startedAt: r.startedAt.toISOString(), finishedAt: r.finishedAt?.toISOString() ?? null }));
}
