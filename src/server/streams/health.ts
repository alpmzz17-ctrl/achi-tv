import { prisma } from "../db";
import { logger } from "../logger";
import type { StreamHealth, StreamSource } from "@/generated/prisma/client";
import { adapterFor, upstreamUrl } from "./providers";
import { env } from "../env";
import { youtubeHealth, youtubeLiveStateCached, youtubeVideoId } from "./youtube";

const TIMEOUT_MS = 8000;
const DEGRADED_LATENCY_MS = 3000;

export type HealthResult = { status: StreamHealth; httpStatus: number | null; latencyMs: number | null; error: string | null };

/** Fetches the source manifest server-side and classifies availability. */
export async function probeSource(source: StreamSource, fetchImpl: typeof fetch = fetch): Promise<HealthResult> {
  const started = Date.now();
  try {
    const adapter = adapterFor(source.kind);
    const url = adapter.probeUrl(source);
    const res = await fetchImpl(url, { signal: AbortSignal.timeout(TIMEOUT_MS), headers: { "user-agent": "ACHI-TV-HealthCheck/1.0" } });
    const latencyMs = Date.now() - started;
    if (!res.ok) {
      // YouTube oEmbed: 401/403 = the owner disabled embedding; 404 = removed or private.
      const hint = source.kind === "YOUTUBE" && (res.status === 401 || res.status === 403) ? " (embedding disabled by the channel)" : "";
      return { status: "OFFLINE", httpStatus: res.status, latencyMs, error: `HTTP ${res.status}${hint}` };
    }
    if (adapter.probe === "http") {
      await res.body?.cancel().catch(() => {});
      // YouTube: oEmbed only proves the video exists and may be embedded. With a Data API key the
      // source is ONLINE only while the broadcast is actually live (or for a normal public video).
      if (source.kind === "YOUTUBE") {
        const key = env().YOUTUBE_API_KEY;
        const id = youtubeVideoId(upstreamUrl(source));
        if (key && id) {
          const state = (await youtubeLiveStateCached([id], key, fetchImpl)).get(id);
          const verdict = youtubeHealth(state);
          return { status: verdict.status, httpStatus: res.status, latencyMs, error: verdict.error };
        }
        if (!key) return { status: "ONLINE", httpStatus: res.status, latencyMs, error: "Embeddable; live state not verified (YOUTUBE_API_KEY not set)" };
      }
      return { status: latencyMs > DEGRADED_LATENCY_MS ? "DEGRADED" : "ONLINE", httpStatus: res.status, latencyMs, error: null };
    }
    const text = (await res.text()).slice(0, 2048);
    if (!text.trimStart().startsWith("#EXTM3U")) return { status: "DEGRADED", httpStatus: res.status, latencyMs, error: "Response is not an HLS playlist" };
    return { status: latencyMs > DEGRADED_LATENCY_MS ? "DEGRADED" : "ONLINE", httpStatus: res.status, latencyMs, error: null };
  } catch (err) {
    return { status: "OFFLINE", httpStatus: null, latencyMs: Date.now() - started, error: (err as Error).message.slice(0, 300) };
  }
}

export async function checkSource(sourceId: string, fetchImpl?: typeof fetch) {
  const source = await prisma.streamSource.findUnique({ where: { id: sourceId } });
  if (!source) return null;
  const r = await probeSource(source, fetchImpl);
  await prisma.$transaction([
    prisma.streamHealthCheck.create({ data: { sourceId, status: r.status, httpStatus: r.httpStatus, latencyMs: r.latencyMs, error: r.error } }),
    prisma.streamSource.update({
      where: { id: sourceId },
      data: {
        health: r.status,
        lastCheckedAt: new Date(),
        lastLatencyMs: r.latencyMs,
        lastError: r.error,
        consecutiveFailures: r.status === "OFFLINE" ? { increment: 1 } : 0,
      },
    }),
  ]);
  if (r.status === "OFFLINE") logger.warn({ sourceId, error: r.error }, "stream source offline");
  return r;
}

/** Checks all enabled sources (used by the worker) and trims history to the latest 500 checks per source. */
export async function checkAllSources() {
  const sources = await prisma.streamSource.findMany({ where: { isEnabled: true }, select: { id: true, kind: true, encryptedUrl: true } });
  // one Data API call for every YouTube source of this round (the per-source checks hit the cache)
  const key = env().YOUTUBE_API_KEY;
  if (key) {
    const ids = sources.filter((s) => s.kind === "YOUTUBE").map((s) => {
      try {
        return youtubeVideoId(upstreamUrl(s));
      } catch {
        return null;
      }
    }).filter((id): id is string => Boolean(id));
    await youtubeLiveStateCached(ids, key).catch((err) => logger.warn({ err: (err as Error).message }, "YouTube live-state prefetch failed"));
  }
  for (const s of sources) {
    await checkSource(s.id);
    const old = await prisma.streamHealthCheck.findMany({ where: { sourceId: s.id }, orderBy: { checkedAt: "desc" }, skip: 500, select: { id: true } });
    if (old.length) await prisma.streamHealthCheck.deleteMany({ where: { id: { in: old.map((o) => o.id) } } });
  }
  return sources.length;
}
