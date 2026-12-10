import { prisma } from "../db";
import { env } from "../env";
import { ApiError, Errors } from "../http";
import { sha256 } from "../crypto";
import { hasPermission } from "../auth/rbac";
import type { AuthUser } from "../auth/session";
import type { PlaybackDTO } from "@/lib/types";
import { getSetting } from "../services/settings";
import { PUBLIC_EVENT_WHERE, validLicenseWhere } from "../services/events";
import { adapterFor } from "./providers";
import { isOngoing } from "@/lib/status";

export function territoryAllowed(territories: string[], country: string | null) {
  if (!territories.length || territories.includes("WORLD")) return true;
  if (!country) return true; // no geo information available (GEO_COUNTRY_HEADER not configured)
  return territories.map((t) => t.toUpperCase()).includes(country.toUpperCase());
}

export function viewerCountry(req: Request): string | null {
  const header = env().GEO_COUNTRY_HEADER;
  if (!header) return null;
  const v = req.headers.get(header);
  return v && /^[A-Za-z]{2}$/.test(v) ? v.toUpperCase() : null;
}

/**
 * Authorizes playback of one source of one event and returns a player URL.
 * Checks: event is public & LIVE (or caller is staff previewing), login policy,
 * source enabled, a currently valid distribution license covering the viewer's territory.
 */
export async function authorizePlayback(opts: { eventIdOrSlug: string; sourceId?: string | null; user: AuthUser | null; country: string | null; preview?: boolean }): Promise<PlaybackDTO> {
  const isStaff = Boolean(opts.user && hasPermission(opts.user.permissions, "streams:read"));
  const preview = Boolean(opts.preview && isStaff);
  const now = new Date();

  const event = await prisma.event.findFirst({
    where: { OR: [{ id: opts.eventIdOrSlug }, { slug: opts.eventIdOrSlug }], ...(preview ? { deletedAt: null } : PUBLIC_EVENT_WHERE) },
    include: {
      streams: {
        orderBy: { priority: "asc" },
        include: { source: { include: { licenses: { where: validLicenseWhere(now) } } } },
      },
    },
  });
  if (!event) throw Errors.notFound("Event not found");
  if (!preview && !isOngoing(event.status)) throw new ApiError(409, "EVENT_NOT_LIVE", "The event is not live");

  const requireAuth = await getSetting<boolean>("playback.requireAuth", false);
  if (requireAuth && !opts.user) throw Errors.unauthorized("Sign in to watch");

  const candidates = event.streams.filter(
    (s) => s.source.isEnabled && s.source.licenses.some((l) => territoryAllowed(l.territories, opts.country)),
  );
  if (!candidates.length) throw new ApiError(409, "NO_AUTHORIZED_SOURCE", "No authorized source is available");

  const chosen = opts.sourceId
    ? candidates.find((s) => s.id === opts.sourceId)
    : (candidates.find((s) => s.source.health !== "OFFLINE") ?? candidates[0]);
  if (!chosen) throw Errors.notFound("Source not available for this event");

  const adapter = adapterFor(chosen.source.kind);
  let url: string;
  let expiresAt: Date | null;
  try {
    ({ url, expiresAt } = adapter.playbackUrl(chosen.source, { eventId: event.id, userId: opts.user?.id }));
  } catch {
    // misconfigured source (bad key, host no longer allow-listed …): never leak details to viewers
    throw new ApiError(409, "SOURCE_MISCONFIGURED", "This source is temporarily unavailable");
  }
  return {
    sourceId: chosen.id,
    label: chosen.label ?? chosen.source.name,
    providerName: chosen.source.providerName,
    player: adapter.player,
    url,
    expiresAt: expiresAt?.toISOString() ?? null,
  };
}

/** Records a view; de-duplicated per viewer per event per 30 minutes. */
export async function recordView(eventId: string, viewer: { userId?: string | null; anonymousId?: string | null }, sourceId?: string | null) {
  const key = viewer.userId ? `u:${viewer.userId}` : viewer.anonymousId ? `a:${viewer.anonymousId}` : null;
  if (!key) return false;
  const viewerKey = sha256(key);
  const since = new Date(Date.now() - 30 * 60 * 1000);
  const recent = await prisma.viewHistory.findFirst({ where: { eventId, viewerKey, startedAt: { gte: since } }, select: { id: true } });
  if (recent) return false;
  const event = await prisma.event.findFirst({ where: { id: eventId, ...PUBLIC_EVENT_WHERE }, select: { id: true } });
  if (!event) throw Errors.notFound("Event not found");
  let validSource: string | null = null;
  if (sourceId) {
    const es = await prisma.eventStream.findFirst({ where: { id: sourceId, eventId }, select: { sourceId: true } });
    validSource = es?.sourceId ?? null;
  }
  await prisma.$transaction([
    prisma.viewHistory.create({ data: { eventId, viewerKey, userId: viewer.userId ?? null, sourceId: validSource } }),
    prisma.event.update({ where: { id: eventId }, data: { viewCount: { increment: 1 } } }),
  ]);
  return true;
}

export async function recordPlaybackError(input: { eventId: string; eventStreamId?: string | null; userId?: string | null; code: string; message?: string | null; userAgent?: string | null }) {
  let sourceId: string | null = null;
  if (input.eventStreamId) {
    const es = await prisma.eventStream.findFirst({ where: { id: input.eventStreamId, eventId: input.eventId }, select: { sourceId: true } });
    sourceId = es?.sourceId ?? null;
  }
  const event = await prisma.event.findUnique({ where: { id: input.eventId }, select: { id: true } });
  await prisma.playbackError.create({
    data: {
      eventId: event?.id ?? null,
      sourceId,
      userId: input.userId ?? null,
      code: input.code.slice(0, 80),
      message: input.message?.slice(0, 500) ?? null,
      userAgent: input.userAgent?.slice(0, 300) ?? null,
    },
  });
}
