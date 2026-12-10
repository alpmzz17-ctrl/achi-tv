import { prisma } from "../db";
import { logger } from "../logger";
import type { StreamHealth, StreamSource } from "@/generated/prisma/client";
import { adapterFor } from "./providers";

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
  const sources = await prisma.streamSource.findMany({ where: { isEnabled: true }, select: { id: true } });
  for (const s of sources) {
    await checkSource(s.id);
    const old = await prisma.streamHealthCheck.findMany({ where: { sourceId: s.id }, orderBy: { checkedAt: "desc" }, skip: 500, select: { id: true } });
    if (old.length) await prisma.streamHealthCheck.deleteMany({ where: { id: { in: old.map((o) => o.id) } } });
  }
  return sources.length;
}
