import { getRedis } from "./redis";

/** Fixed-window rate limiter. Redis-backed when available so limits hold across instances. */
const buckets = new Map<string, { count: number; resetAt: number }>();

export type RateLimitResult = { allowed: boolean; remaining: number; resetAt: number };

export async function rateLimit(key: string, limit: number, windowSeconds: number): Promise<RateLimitResult> {
  const now = Date.now();
  const windowId = Math.floor(now / (windowSeconds * 1000));
  const resetAt = (windowId + 1) * windowSeconds * 1000;
  const redis = getRedis();
  if (redis && redis.status === "ready") {
    try {
      const k = `achi:rl:${key}:${windowId}`;
      const count = await redis.incr(k);
      if (count === 1) await redis.expire(k, windowSeconds + 1);
      return { allowed: count <= limit, remaining: Math.max(0, limit - count), resetAt };
    } catch {
      /* fall through to memory */
    }
  }
  const k = `${key}:${windowId}`;
  const b = buckets.get(k);
  if (!b) {
    if (buckets.size > 10_000) for (const [bk, bv] of buckets) if (bv.resetAt < now) buckets.delete(bk);
    buckets.set(k, { count: 1, resetAt });
    return { allowed: true, remaining: limit - 1, resetAt };
  }
  b.count += 1;
  return { allowed: b.count <= limit, remaining: Math.max(0, limit - b.count), resetAt };
}

export function resetRateLimits() {
  buckets.clear();
}
