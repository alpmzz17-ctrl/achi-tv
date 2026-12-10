import type { z } from "zod";
import { prisma } from "../../db";
import { invalidate, CacheNS } from "../../cache";
import { encrypt } from "../../crypto";
import { Errors } from "../../http";
import type { Prisma, StreamSource } from "@/generated/prisma/client";
import type { licenseInput, streamSourceInput } from "../../validation";
import { maskUrl, upstreamUrl } from "../../streams/providers";
import { checkSource } from "../../streams/health";
import { cloudflareVideo, embedHostAllowed, isTwitchUrl, loadPrivateKey, muxPlaybackId, youtubeEmbedUrl } from "../../streams/video-providers";
import { audit } from "../audit";

type Actor = { id: string; ip?: string | null };
type SourceInput = z.infer<typeof streamSourceInput>;
type LicenseInput = z.infer<typeof licenseInput>;

/** Admin view of a source. The upstream URL is masked and secrets are never returned. */
export function toSourceDTO(
  s: StreamSource & {
    licenses?: { id: string; licensor: string; reference: string; territories: string[]; validFrom: Date; validUntil: Date | null; documentUrl: string | null; notes: string | null }[];
    _count?: { events: number; playbackErrors: number };
  },
) {
  let masked = s.host;
  try {
    masked = maskUrl(upstreamUrl(s));
  } catch {
    /* key rotated or corrupt value */
  }
  const now = Date.now();
  return {
    id: s.id,
    name: s.name,
    providerName: s.providerName,
    kind: s.kind,
    host: s.host,
    maskedUrl: masked,
    hasSigningSecret: Boolean(s.encryptedSecret),
    signingOptions: s.signingOptions,
    isEnabled: s.isEnabled,
    health: s.health,
    lastCheckedAt: s.lastCheckedAt?.toISOString() ?? null,
    lastLatencyMs: s.lastLatencyMs,
    lastError: s.lastError,
    consecutiveFailures: s.consecutiveFailures,
    createdAt: s.createdAt.toISOString(),
    updatedAt: s.updatedAt.toISOString(),
    eventCount: s._count?.events ?? 0,
    errorCount: s._count?.playbackErrors ?? 0,
    licensed: (s.licenses ?? []).some((l) => l.validFrom.getTime() <= now && (!l.validUntil || l.validUntil.getTime() >= now)),
    licenses: (s.licenses ?? []).map((l) => ({
      id: l.id,
      licensor: l.licensor,
      reference: l.reference,
      territories: l.territories,
      validFrom: l.validFrom.toISOString(),
      validUntil: l.validUntil?.toISOString() ?? null,
      documentUrl: l.documentUrl,
      notes: l.notes,
      active: l.validFrom.getTime() <= now && (!l.validUntil || l.validUntil.getTime() >= now),
    })),
  };
}

const sourceInclude = { licenses: { orderBy: { validFrom: "desc" } }, _count: { select: { events: true, playbackErrors: true } } } satisfies Prisma.StreamSourceInclude;

export async function listSources() {
  const rows = await prisma.streamSource.findMany({ include: sourceInclude, orderBy: [{ isEnabled: "desc" }, { name: "asc" }] });
  return rows.map(toSourceDTO);
}

export async function getSource(id: string) {
  const s = await prisma.streamSource.findUnique({ where: { id }, include: sourceInclude });
  if (!s) throw Errors.notFound("Source not found");
  const [checks, errors, events] = await Promise.all([
    prisma.streamHealthCheck.findMany({ where: { sourceId: id }, orderBy: { checkedAt: "desc" }, take: 50 }),
    prisma.playbackError.findMany({ where: { sourceId: id }, orderBy: { createdAt: "desc" }, take: 50, include: { event: { select: { title: true, slug: true } } } }),
    prisma.eventStream.findMany({ where: { sourceId: id }, include: { event: { select: { id: true, title: true, status: true, startsAt: true } } }, orderBy: { createdAt: "desc" }, take: 50 }),
  ]);
  return {
    ...toSourceDTO(s),
    checks: checks.map((c) => ({ id: c.id, status: c.status, httpStatus: c.httpStatus, latencyMs: c.latencyMs, error: c.error, checkedAt: c.checkedAt.toISOString() })),
    errors: errors.map((e) => ({ id: e.id, code: e.code, message: e.message, createdAt: e.createdAt.toISOString(), event: e.event })),
    events: events.map((e) => ({ ...e.event, startsAt: e.event.startsAt.toISOString(), priority: e.priority })),
  };
}

/** Kind-specific checks so a misconfigured source is rejected when saved, not when a viewer presses play. */
function validateKind(input: SourceInput, hasStoredSecret: boolean) {
  const fail = (message: string, path = "url") => {
    throw Errors.unprocessable(message, [{ path, message }]);
  };
  const needsKey = input.kind === "HLS_SIGNED" || input.kind === "MUX_SIGNED" || input.kind === "CLOUDFLARE_SIGNED";
  if (needsKey && !input.signingSecret && !hasStoredSecret) fail("This source type needs a signing secret / key", "signingSecret");
  if ((input.kind === "MUX_SIGNED" || input.kind === "CLOUDFLARE_SIGNED") && !input.signingOptions?.keyId) fail("Signing key id is required", "signingOptions.keyId");
  if (input.signingSecret && (input.kind === "MUX_SIGNED" || input.kind === "CLOUDFLARE_SIGNED")) {
    try {
      loadPrivateKey(input.signingSecret);
    } catch (err) {
      fail((err as Error).message, "signingSecret");
    }
  }
  if (!input.url) return;
  try {
    if (input.kind === "MUX_SIGNED") muxPlaybackId(input.url);
    if (input.kind === "CLOUDFLARE_SIGNED") cloudflareVideo(input.url);
    if (input.kind === "YOUTUBE") youtubeEmbedUrl(input.url);
  } catch (err) {
    fail((err as Error).message);
  }
  if (input.kind === "EMBED") {
    if (!input.url.startsWith("https://")) fail("Embed URL must use https");
    if (!isTwitchUrl(input.url) && !embedHostAllowed(input.url)) fail(`Host ${new URL(input.url).hostname} is not in EMBED_ALLOWED_HOSTS — add the licensed provider's player host to that environment variable first`);
  }
}

export async function createSource(input: SourceInput, actor: Actor) {
  if (!input.url) throw Errors.unprocessable("Stream URL is required", [{ path: "url", message: "required" }]);
  validateKind(input, false);
  const s = await prisma.streamSource.create({
    data: {
      name: input.name,
      providerName: input.providerName,
      kind: input.kind,
      encryptedUrl: encrypt(input.url),
      host: new URL(input.url).host,
      encryptedSecret: input.signingSecret ? encrypt(input.signingSecret) : null,
      signingOptions: (input.signingOptions ?? undefined) as Prisma.InputJsonValue | undefined,
      isEnabled: input.isEnabled,
    },
    include: sourceInclude,
  });
  await audit({ actorId: actor.id, action: "stream.create", entityType: "StreamSource", entityId: s.id, summary: `${s.name} (${s.kind}, ${s.host})`, ip: actor.ip });
  return toSourceDTO(s);
}

export async function updateSource(id: string, input: SourceInput, actor: Actor) {
  const before = await prisma.streamSource.findUnique({ where: { id } });
  if (!before) throw Errors.notFound("Source not found");
  validateKind({ ...input, url: input.url ?? (input.kind !== before.kind ? upstreamUrl(before) : undefined) }, Boolean(before.encryptedSecret));
  const s = await prisma.streamSource.update({
    where: { id },
    data: {
      name: input.name,
      providerName: input.providerName,
      kind: input.kind,
      isEnabled: input.isEnabled,
      signingOptions: (input.signingOptions ?? undefined) as Prisma.InputJsonValue | undefined,
      ...(input.url ? { encryptedUrl: encrypt(input.url), host: new URL(input.url).host, health: "UNKNOWN", consecutiveFailures: 0 } : {}),
      ...(input.signingSecret ? { encryptedSecret: encrypt(input.signingSecret) } : {}),
    },
    include: sourceInclude,
  });
  await invalidate(CacheNS.events);
  await audit({
    actorId: actor.id,
    action: "stream.update",
    entityType: "StreamSource",
    entityId: id,
    summary: s.name,
    metadata: { urlChanged: Boolean(input.url), secretChanged: Boolean(input.signingSecret), enabled: input.isEnabled },
    ip: actor.ip,
  });
  return toSourceDTO(s);
}

export async function setSourceEnabled(id: string, isEnabled: boolean, actor: Actor) {
  const s = await prisma.streamSource.update({ where: { id }, data: { isEnabled }, include: sourceInclude });
  await invalidate(CacheNS.events);
  await audit({ actorId: actor.id, action: isEnabled ? "stream.enable" : "stream.disable", entityType: "StreamSource", entityId: id, summary: s.name, ip: actor.ip });
  return toSourceDTO(s);
}

export async function deleteSource(id: string, actor: Actor) {
  const s = await prisma.streamSource.findUnique({ where: { id }, include: { _count: { select: { events: true } } } });
  if (!s) throw Errors.notFound("Source not found");
  if (s._count.events > 0) throw Errors.conflict("Source is assigned to events; unassign it or disable it instead");
  await prisma.streamSource.delete({ where: { id } });
  await audit({ actorId: actor.id, action: "stream.delete", entityType: "StreamSource", entityId: id, summary: s.name, ip: actor.ip });
}

export async function addLicense(sourceId: string, input: LicenseInput, actor: Actor) {
  if (!(await prisma.streamSource.count({ where: { id: sourceId } }))) throw Errors.notFound("Source not found");
  if (input.validUntil && input.validUntil <= input.validFrom) throw Errors.unprocessable("validUntil must be after validFrom");
  const l = await prisma.contentLicense.create({
    data: { sourceId, ...input, validUntil: input.validUntil ?? null, documentUrl: input.documentUrl ?? null, notes: input.notes ?? null, createdById: actor.id },
  });
  await invalidate(CacheNS.events);
  await audit({ actorId: actor.id, action: "license.create", entityType: "ContentLicense", entityId: l.id, summary: `${l.licensor} / ${l.reference}`, metadata: { sourceId, territories: l.territories }, ip: actor.ip });
  return l;
}

export async function deleteLicense(sourceId: string, licenseId: string, actor: Actor) {
  const l = await prisma.contentLicense.findFirst({ where: { id: licenseId, sourceId } });
  if (!l) throw Errors.notFound("License not found");
  await prisma.contentLicense.delete({ where: { id: licenseId } });
  await invalidate(CacheNS.events);
  await audit({ actorId: actor.id, action: "license.delete", entityType: "ContentLicense", entityId: licenseId, summary: `${l.licensor} / ${l.reference}`, ip: actor.ip });
}

export async function runHealthCheck(id: string, actor: Actor) {
  const r = await checkSource(id);
  if (!r) throw Errors.notFound("Source not found");
  await audit({ actorId: actor.id, action: "stream.check", entityType: "StreamSource", entityId: id, summary: r.status, ip: actor.ip });
  return r;
}

export async function recentPlaybackErrors(limit = 50) {
  const rows = await prisma.playbackError.findMany({
    orderBy: { createdAt: "desc" },
    take: limit,
    include: { source: { select: { id: true, name: true } }, event: { select: { id: true, title: true, slug: true } } },
  });
  return rows.map((r) => ({ id: r.id, code: r.code, message: r.message, createdAt: r.createdAt.toISOString(), source: r.source, event: r.event }));
}
