import { prisma } from "../db";
import { verifyToken } from "../crypto";
import { Errors } from "../http";
import { validLicenseWhere } from "../services/events";
import { upstreamUrl } from "./providers";

export type ProxyToken = { s: string; e: string; u: string | null; exp: number };

const PLAYLIST_TYPES = ["application/vnd.apple.mpegurl", "application/x-mpegurl", "audio/mpegurl", "audio/x-mpegurl"];

export function isPlaylist(contentType: string | null, url: string) {
  const ct = (contentType ?? "").toLowerCase();
  return PLAYLIST_TYPES.some((t) => ct.includes(t)) || /\.m3u8($|\?)/i.test(url);
}

function encodeTarget(abs: string) {
  return Buffer.from(abs).toString("base64url");
}

export function decodeTarget(v: string) {
  return Buffer.from(v, "base64url").toString("utf8");
}

/**
 * Rewrites every URI in an HLS playlist (segment lines and URI="…" attributes) so that it
 * points back at the proxy. Absolute URLs are resolved against the playlist URL first.
 */
export function rewritePlaylist(body: string, playlistUrl: string, proxyBase: string): string {
  const toProxy = (ref: string) => `${proxyBase}/r?u=${encodeTarget(new URL(ref, playlistUrl).toString())}`;
  return body
    .split(/\r?\n/)
    .map((line) => {
      const trimmed = line.trim();
      if (!trimmed) return line;
      if (trimmed.startsWith("#")) return line.replace(/URI="([^"]+)"/g, (_, uri: string) => `URI="${toProxy(uri)}"`);
      return toProxy(trimmed);
    })
    .join("\n");
}

/** Validates a proxy token and resolves the upstream URL the request may fetch. */
export async function resolveProxyTarget(token: string, path: string[], targetParam: string | null) {
  const payload = verifyToken<ProxyToken>(token);
  if (!payload) throw Errors.forbidden("Playback token expired or invalid");
  const source = await prisma.streamSource.findFirst({
    where: { id: payload.s, isEnabled: true, kind: "HLS_PROXY", licenses: { some: validLicenseWhere() } },
  });
  if (!source) throw Errors.forbidden("Source is not authorized");
  const event = await prisma.event.findFirst({ where: { id: payload.e, deletedAt: null, streams: { some: { sourceId: source.id } } }, select: { id: true } });
  if (!event) throw Errors.forbidden("Source is not assigned to this event");

  const upstream = upstreamUrl(source);
  const origin = new URL(upstream);
  let target: URL;
  if (path.length === 1 && path[0] === "index.m3u8") {
    target = origin;
  } else if (path.length === 1 && path[0] === "r" && targetParam) {
    try {
      target = new URL(decodeTarget(targetParam));
    } catch {
      throw Errors.badRequest("Invalid target");
    }
    // Never act as an open proxy: only the licensed upstream host is reachable.
    if (target.host !== origin.host || !["http:", "https:"].includes(target.protocol)) throw Errors.forbidden("Target not allowed");
  } else {
    throw Errors.notFound();
  }
  return { target: target.toString(), source };
}
