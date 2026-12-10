/**
 * 24/7 live sports channels. A channel is shown to viewers only when all of these hold:
 *  - published by an admin,
 *  - rights = OFFICIAL_EMBED (the rights holder's own public, embeddable stream) or LICENSED,
 *  - its StreamSource is enabled and has a currently valid ContentLicense.
 * "Watch" is offered only while the source is verified ONLINE/DEGRADED by the health checks.
 * PENDING / REJECTED channels (e.g. unlicensed IPTV relays found during research) never reach viewers.
 */
import { prisma } from "../db";
import { ApiError, Errors } from "../http";
import { encrypt } from "../crypto";
import type { Prisma, StreamKind } from "@/generated/prisma/client";
import { pickLocalized, type Locale } from "@/lib/i18n/config";
import type { ChannelDTO, ChannelStatus, PlaybackDTO, SourceSummaryDTO } from "@/lib/types";
import type { AuthUser } from "../auth/session";
import { getSetting } from "./settings";
import { validLicenseWhere } from "./events";
import { adapterFor } from "../streams/providers";
import { territoryAllowed } from "../streams/playback";
import { isTwitchUrl } from "../streams/video-providers";
import { upstreamUrl } from "../streams/providers";
import { audit } from "./audit";
import { env } from "../env";
import { channelBroadcasts } from "../streams/youtube";
import { logger } from "../logger";

export const PUBLIC_RIGHTS = ["OFFICIAL_EMBED", "LICENSED"] as const;

export function publicChannelWhere(now = new Date()): Prisma.LiveChannelWhereInput {
  return {
    isPublished: true,
    rights: { in: [...PUBLIC_RIGHTS] },
    source: { isEnabled: true, licenses: { some: validLicenseWhere(now) } },
  };
}

const channelInclude = { sport: true, source: true } satisfies Prisma.LiveChannelInclude;
type ChannelRow = Prisma.LiveChannelGetPayload<{ include: typeof channelInclude }>;

export function channelStatus(health: string | null | undefined): ChannelStatus {
  if (health === "ONLINE" || health === "DEGRADED") return "LIVE";
  if (health === "OFFLINE") return "OFFLINE";
  return "UNVERIFIED";
}

export function formatLabel(kind: StreamKind, url?: string | null) {
  if (kind === "YOUTUBE") return "YouTube";
  if (kind === "EMBED") return url && isTwitchUrl(url) ? "Twitch" : "Embed";
  if (kind === "MUX_SIGNED") return "Mux HLS";
  if (kind === "CLOUDFLARE_SIGNED") return "Cloudflare HLS";
  return "HLS";
}

function toChannelDTO(c: ChannelRow, locale: Locale): ChannelDTO {
  let url: string | null = null;
  try {
    url = c.source ? upstreamUrl(c.source) : null;
  } catch {}
  return {
    id: c.id,
    slug: c.slug,
    name: c.name,
    description: c.description,
    sport: { slug: c.sport.slug, name: pickLocalized(c.sport.names, locale), icon: c.sport.icon },
    logoUrl: c.logoUrl,
    country: c.country,
    language: c.language,
    officialUrl: c.officialUrl,
    providerName: c.source?.providerName ?? c.name,
    format: c.source ? formatLabel(c.source.kind, url) : "—",
    rights: c.rights === "LICENSED" ? "LICENSED" : "OFFICIAL_EMBED",
    status: channelStatus(c.source?.health),
    lastVerifiedAt: c.lastVerifiedAt?.toISOString() ?? null,
    lastPlayedAt: c.lastPlayedAt?.toISOString() ?? null,
  };
}

const STATUS_ORDER: Record<ChannelStatus, number> = { LIVE: 0, UNVERIFIED: 1, OFFLINE: 2 };

/** Public channel list: live ones first, then by admin order. */
export async function listPublicChannels(locale: Locale, opts: { sport?: string | null } = {}) {
  const rows = await prisma.liveChannel.findMany({
    where: { ...publicChannelWhere(), ...(opts.sport ? { sport: { slug: opts.sport } } : {}) },
    include: channelInclude,
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
  });
  return rows.map((c) => toChannelDTO(c, locale)).sort((a, b) => STATUS_ORDER[a.status] - STATUS_ORDER[b.status]);
}

export async function getPublicChannel(slug: string, locale: Locale) {
  const c = await prisma.liveChannel.findFirst({ where: { slug, ...publicChannelWhere() }, include: channelInclude });
  if (!c) return null;
  const dto = toChannelDTO(c, locale);
  const source: SourceSummaryDTO = { id: c.id, label: c.name, providerName: dto.providerName, priority: 0, health: c.source!.health };
  return { ...dto, sources: [source] };
}

/** Playback URL for a channel (same adapters as event streams). */
export async function authorizeChannelPlayback(opts: { slug: string; user: AuthUser | null; country: string | null }): Promise<PlaybackDTO> {
  const now = new Date();
  const c = await prisma.liveChannel.findFirst({
    where: { slug: opts.slug, ...publicChannelWhere(now) },
    include: { source: { include: { licenses: { where: validLicenseWhere(now) } } } },
  });
  if (!c?.source) throw Errors.notFound("Channel not found");
  if (c.source.health === "OFFLINE") throw new ApiError(409, "CHANNEL_OFFLINE", "This channel is not broadcasting right now");
  const requireAuth = await getSetting<boolean>("playback.requireAuth", false);
  if (requireAuth && !opts.user) throw Errors.unauthorized("Sign in to watch");
  if (!c.source.licenses.some((l) => territoryAllowed(l.territories, opts.country))) throw new ApiError(409, "NO_AUTHORIZED_SOURCE", "Not available in your region");
  const adapter = adapterFor(c.source.kind);
  try {
    const { url, expiresAt } = adapter.playbackUrl(c.source, { eventId: `channel:${c.id}`, userId: opts.user?.id });
    return { sourceId: c.id, label: c.name, providerName: c.source.providerName, player: adapter.player, url, expiresAt: expiresAt?.toISOString() ?? null };
  } catch {
    throw new ApiError(409, "SOURCE_MISCONFIGURED", "This channel is temporarily unavailable");
  }
}

/** A viewer's player actually started playback: the strongest proof that the channel works. */
export async function recordChannelPlay(slug: string) {
  const c = await prisma.liveChannel.findFirst({ where: { slug, ...publicChannelWhere() }, select: { id: true } });
  if (!c) return false;
  await prisma.liveChannel.update({ where: { id: c.id }, data: { lastPlayedAt: new Date(), viewCount: { increment: 1 } } });
  return true;
}

export async function recordChannelError(slug: string, input: { userId?: string | null; code: string; message?: string | null; userAgent?: string | null }) {
  const c = await prisma.liveChannel.findUnique({ where: { slug }, select: { sourceId: true } });
  if (!c?.sourceId) return false;
  await prisma.playbackError.create({
    data: { sourceId: c.sourceId, userId: input.userId ?? null, code: input.code.slice(0, 80), message: input.message?.slice(0, 500) ?? null, userAgent: input.userAgent?.slice(0, 300) ?? null },
  });
  return true;
}

// ── health follow-up ────────────────────────────────────────────────────────

/**
 * After the source health checks: stamp verified channels, and when a YouTube 24/7 stream has
 * ended (they restart under a new video id), move the source to the channel's current live
 * broadcast. Needs YOUTUBE_API_KEY; without it the channel just shows as offline.
 */
export async function syncChannelHealth(fetchImpl: typeof fetch = fetch) {
  const channels = await prisma.liveChannel.findMany({ where: { sourceId: { not: null } }, include: { source: true } });
  const key = env().YOUTUBE_API_KEY;
  let rotated = 0;
  for (const c of channels) {
    const s = c.source!;
    if (s.health === "ONLINE" || s.health === "DEGRADED") {
      if (s.lastCheckedAt && (!c.lastVerifiedAt || s.lastCheckedAt > c.lastVerifiedAt)) {
        await prisma.liveChannel.update({ where: { id: c.id }, data: { lastVerifiedAt: s.lastCheckedAt } });
      }
      continue;
    }
    if (s.health !== "OFFLINE" || s.kind !== "YOUTUBE" || !c.youtubeChannelId || !key) continue;
    try {
      const live = (await channelBroadcasts(c.youtubeChannelId, key, fetchImpl)).filter((b) => b.live === "live");
      const next = live[0];
      if (!next) continue;
      const url = `https://www.youtube.com/watch?v=${next.id}`;
      await prisma.streamSource.update({ where: { id: s.id }, data: { encryptedUrl: encrypt(url), host: "www.youtube.com", health: "UNKNOWN", consecutiveFailures: 0, lastError: null } });
      rotated++;
    } catch (err) {
      logger.warn({ channel: c.slug, err: (err as Error).message }, "channel live-stream lookup failed");
    }
  }
  return { channels: channels.length, rotated };
}

// ── admin ───────────────────────────────────────────────────────────────────

type Actor = { id: string; ip?: string | null };

export type ChannelInput = {
  slug: string;
  name: string;
  description?: string | null;
  sportId: string;
  logoUrl?: string | null;
  logoSource?: string | null;
  country: string;
  language: string;
  officialUrl: string;
  youtubeChannelId?: string | null;
  sourceId?: string | null;
  rights: "OFFICIAL_EMBED" | "LICENSED" | "PENDING" | "REJECTED";
  rightsNote?: string | null;
  isPublished: boolean;
  sortOrder: number;
};

export async function adminListChannels() {
  const rows = await prisma.liveChannel.findMany({
    include: { sport: true, source: { include: { licenses: { where: validLicenseWhere() } } } },
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
  });
  return rows.map((c) => ({
    id: c.id,
    slug: c.slug,
    name: c.name,
    description: c.description,
    sportId: c.sportId,
    sportSlug: c.sport.slug,
    logoUrl: c.logoUrl,
    logoSource: c.logoSource,
    country: c.country,
    language: c.language,
    officialUrl: c.officialUrl,
    youtubeChannelId: c.youtubeChannelId,
    sourceId: c.sourceId,
    sourceName: c.source?.name ?? null,
    format: c.source ? formatLabel(c.source.kind) : null,
    health: c.source?.health ?? null,
    sourceEnabled: c.source?.isEnabled ?? false,
    licensed: Boolean(c.source?.licenses.length),
    rights: c.rights,
    rightsNote: c.rightsNote,
    isPublished: c.isPublished,
    sortOrder: c.sortOrder,
    lastVerifiedAt: c.lastVerifiedAt?.toISOString() ?? null,
    lastPlayedAt: c.lastPlayedAt?.toISOString() ?? null,
    lastError: c.source?.lastError ?? null,
    viewCount: c.viewCount,
    visible: c.isPublished && (PUBLIC_RIGHTS as readonly string[]).includes(c.rights) && Boolean(c.source?.isEnabled && c.source.licenses.length),
  }));
}

async function assertSource(sourceId: string | null | undefined, channelId?: string) {
  if (!sourceId) return;
  const s = await prisma.streamSource.findUnique({ where: { id: sourceId }, include: { channel: { select: { id: true } } } });
  if (!s) throw Errors.unprocessable("Stream source not found", [{ path: "sourceId", message: "not found" }]);
  if (s.channel && s.channel.id !== channelId) throw Errors.conflict("This stream source already belongs to another channel");
}

function data(input: ChannelInput) {
  return {
    slug: input.slug,
    name: input.name,
    description: input.description || null,
    sportId: input.sportId,
    logoUrl: input.logoUrl || null,
    logoSource: input.logoSource || null,
    country: input.country.toUpperCase(),
    language: input.language.toLowerCase(),
    officialUrl: input.officialUrl,
    youtubeChannelId: input.youtubeChannelId || null,
    sourceId: input.sourceId || null,
    rights: input.rights,
    rightsNote: input.rightsNote || null,
    // a channel without confirmed rights can never be published
    isPublished: input.isPublished && (PUBLIC_RIGHTS as readonly string[]).includes(input.rights),
    sortOrder: input.sortOrder,
  };
}

export async function createChannel(input: ChannelInput, actor: Actor) {
  await assertSource(input.sourceId);
  if (await prisma.liveChannel.findUnique({ where: { slug: input.slug } })) throw Errors.conflict("Slug already in use");
  const c = await prisma.liveChannel.create({ data: data(input) });
  await audit({ actorId: actor.id, action: "channel.create", entityType: "LiveChannel", entityId: c.id, summary: `${c.name} (${c.rights})`, ip: actor.ip });
  return c;
}

export async function updateChannel(id: string, input: ChannelInput, actor: Actor) {
  await assertSource(input.sourceId, id);
  const clash = await prisma.liveChannel.findUnique({ where: { slug: input.slug } });
  if (clash && clash.id !== id) throw Errors.conflict("Slug already in use");
  const c = await prisma.liveChannel.update({ where: { id }, data: data(input) }).catch(() => {
    throw Errors.notFound("Channel not found");
  });
  await audit({ actorId: actor.id, action: "channel.update", entityType: "LiveChannel", entityId: id, summary: `${c.name} (${c.rights}, ${c.isPublished ? "published" : "hidden"})`, ip: actor.ip });
  return c;
}

export async function deleteChannel(id: string, actor: Actor) {
  const c = await prisma.liveChannel.delete({ where: { id } }).catch(() => {
    throw Errors.notFound("Channel not found");
  });
  await audit({ actorId: actor.id, action: "channel.delete", entityType: "LiveChannel", entityId: id, summary: c.name, ip: actor.ip });
}
