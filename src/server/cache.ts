import { getRedis } from "./redis";

/**
 * Small read-through cache for hot public queries (live/upcoming lists, categories).
 * Redis when configured (shared across instances), otherwise a bounded in-process map.
 * Invalidation is namespace based: bumping a namespace version orphans all its keys.
 */
type Entry = { value: unknown; expires: number };
const memory = new Map<string, Entry>();
const versions = new Map<string, number>();
const MAX_ENTRIES = 1000;

async function namespaceVersion(ns: string): Promise<number> {
  const redis = getRedis();
  if (redis && redis.status === "ready") {
    const v = await redis.get(`achi:nsv:${ns}`).catch(() => null);
    return v ? Number(v) : 0;
  }
  return versions.get(ns) ?? 0;
}

export async function cached<T>(ns: string, key: string, ttlSeconds: number, load: () => Promise<T>): Promise<T> {
  const v = await namespaceVersion(ns);
  const fullKey = `achi:c:${ns}:${v}:${key}`;
  const redis = getRedis();
  if (redis && redis.status === "ready") {
    const hit = await redis.get(fullKey).catch(() => null);
    if (hit) return JSON.parse(hit) as T;
    const value = await load();
    await redis.set(fullKey, JSON.stringify(value), "EX", ttlSeconds).catch(() => {});
    return value;
  }
  const entry = memory.get(fullKey);
  if (entry && entry.expires > Date.now()) return entry.value as T;
  const value = await load();
  if (memory.size >= MAX_ENTRIES) {
    const oldest = memory.keys().next().value;
    if (oldest) memory.delete(oldest);
  }
  memory.set(fullKey, { value, expires: Date.now() + ttlSeconds * 1000 });
  return value;
}

export async function invalidate(...namespaces: string[]) {
  const redis = getRedis();
  for (const ns of namespaces) {
    versions.set(ns, (versions.get(ns) ?? 0) + 1);
    if (redis && redis.status === "ready") await redis.incr(`achi:nsv:${ns}`).catch(() => {});
  }
  if (!redis) {
    for (const k of memory.keys()) if (namespaces.some((ns) => k.startsWith(`achi:c:${ns}:`))) memory.delete(k);
  }
}

export const CacheNS = {
  events: "events",
  categories: "categories",
  content: "content",
} as const;
