import { ProviderError, type ProviderId } from "./types";

const TIMEOUT_MS = 15_000;

/**
 * GET + JSON with a timeout. Errors never include the request URL or headers, because some
 * providers put the API key in the URL path (TheSportsDB) and it must not reach logs or the UI.
 */
/** Minimum spacing between two requests to one provider (free-tier rate limits). */
const MIN_SPACING_MS: Partial<Record<ProviderId, number>> = {
  thesportsdb: 2_200, // 30 requests/minute on the free key
  "football-data": 6_500, // 10 requests/minute on the free plan
  jolpica: 400, // 4/s burst, 500/hour sustained
  openligadb: 500, // community server: stay gentle
};
const nextSlot = new Map<ProviderId, number>();

/** Waits for this provider's next free request slot (real network only; tests pass a stub fetch). */
async function pace(provider: ProviderId, fetchImpl: typeof fetch) {
  const gap = MIN_SPACING_MS[provider];
  if (!gap || fetchImpl !== globalThis.fetch) return;
  const now = Date.now();
  const at = Math.max(now, nextSlot.get(provider) ?? 0);
  nextSlot.set(provider, at + gap);
  if (at > now) await new Promise((r) => setTimeout(r, at - now));
}

export async function getJson<T>(provider: ProviderId, fetchImpl: typeof fetch, url: string, headers: Record<string, string> = {}): Promise<T> {
  await pace(provider, fetchImpl);
  let res: Response;
  try {
    res = await fetchImpl(url, { headers: { accept: "application/json", "user-agent": "ACHI-TV/1.0 (+sports schedule sync)", ...headers }, signal: AbortSignal.timeout(TIMEOUT_MS) });
  } catch (err) {
    const msg = (err as Error).name === "TimeoutError" ? "request timed out" : "network error";
    throw new ProviderError(`${provider}: ${msg}`, provider, undefined, true);
  }
  if (res.status === 429) throw new ProviderError(`${provider}: rate limit reached (HTTP 429), try again later`, provider, 429, true);
  if (res.status === 401 || res.status === 403) throw new ProviderError(`${provider}: API key rejected or plan does not include this resource (HTTP ${res.status})`, provider, res.status);
  if (!res.ok) throw new ProviderError(`${provider}: HTTP ${res.status}`, provider, res.status, res.status >= 500);
  const text = await res.text();
  if (!text.trim()) return {} as T;
  try {
    return JSON.parse(text) as T;
  } catch {
    // Cloudflare rate-limit pages ("error code: 1015") are plain text with HTTP 200 on some edges.
    if (/1015|rate limit/i.test(text)) throw new ProviderError(`${provider}: rate limit reached, try again later`, provider, 429, true);
    throw new ProviderError(`${provider}: response was not JSON`, provider, res.status);
  }
}

/** YYYY-MM-DD in UTC. */
export function isoDay(d: Date) {
  return d.toISOString().slice(0, 10);
}

export function addDaysUtc(d: Date, days: number) {
  return new Date(d.getTime() + days * 86_400_000);
}

/** Splits [from, to] into inclusive windows of at most `maxDays` days. */
export function dayWindows(from: Date, to: Date, maxDays: number): [Date, Date][] {
  const out: [Date, Date][] = [];
  let start = from;
  while (start <= to) {
    const end = new Date(Math.min(addDaysUtc(start, maxDays - 1).getTime(), to.getTime()));
    out.push([start, end]);
    start = addDaysUtc(end, 1);
  }
  return out;
}

export function scoreString(v: unknown): string | null {
  if (v === null || v === undefined || v === "") return null;
  return String(v);
}

/** Football-style seasons start in July: Dec 2026 → 2026, Mar 2027 → 2026. */
export function europeanSeasonStartYear(now: Date) {
  return now.getUTCMonth() >= 6 ? now.getUTCFullYear() : now.getUTCFullYear() - 1;
}

export function httpsOnly(url: unknown): string | null {
  return typeof url === "string" && /^https:\/\//i.test(url) ? url : null;
}
