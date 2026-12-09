import { Redis } from "ioredis";
import { env } from "./env";
import { logger } from "./logger";

const g = globalThis as unknown as { __achiRedis?: Redis | null };

/** Returns a shared Redis client when REDIS_URL is configured, otherwise null (memory fallbacks are used). */
export function getRedis(): Redis | null {
  if (g.__achiRedis !== undefined) return g.__achiRedis;
  const url = env().REDIS_URL;
  if (!url) {
    g.__achiRedis = null;
    return null;
  }
  const client = new Redis(url, { maxRetriesPerRequest: 2, enableOfflineQueue: false, lazyConnect: false });
  client.on("error", (err) => logger.warn({ err: err.message }, "redis error"));
  g.__achiRedis = client;
  return client;
}
