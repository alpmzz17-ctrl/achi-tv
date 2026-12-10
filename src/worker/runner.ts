import pg from "pg";
import { env } from "@/server/env";
import { logger } from "@/server/logger";
import { syncAssetRegistry } from "@/server/assets/sync";
import { discoverOfficialBroadcasts } from "@/server/streams/official-channels";
import { syncChannelHealth } from "@/server/services/channels";
import { runAutoStatus, runCleanup, runDataSync, runHealthChecks, runScheduledAnnouncements, runStartingSoon, runTelegramDelivery } from "./jobs";

const LOCK_KEY = 772_031_337; // shared by every worker instance (standalone or embedded in the web app)

async function timed<T>(name: string, fn: () => Promise<T>) {
  const started = Date.now();
  try {
    const result = await fn();
    logger.debug({ job: name, ms: Date.now() - started, result }, "job finished");
    return result;
  } catch (err) {
    logger.error({ job: name, err }, "job failed");
    return null;
  }
}

/**
 * Runs the scheduled jobs every WORKER_INTERVAL_SECONDS. A PostgreSQL session-level advisory lock
 * guarantees a single active runner across all processes, so notifications are never duplicated
 * even when the web app (RUN_WORKER_IN_WEB) and a standalone worker run at the same time.
 * Returns a function that stops the loop.
 */
export async function startWorkerLoop(): Promise<() => Promise<void>> {
  const e = env();
  let stopping = false;
  let lockClient: pg.Client | null = null;
  let lastHealth = 0;
  let lastCleanup = 0;
  let lastDiscovery = 0;
  let lastAssetAudit = Date.now() - 23 * 60 * 60 * 1000; // first audit one hour after start
  let timer: NodeJS.Timeout | null = null;

  const connect = async () => {
    const c = new pg.Client({ connectionString: e.DATABASE_URL });
    c.on("error", (err) => {
      logger.warn({ err: err.message }, "worker lock connection lost; reconnecting");
      lockClient = null;
    });
    await c.connect();
    return c;
  };

  const tick = async () => {
    if (stopping) return;
    try {
      lockClient ??= await connect();
      const { rows } = await lockClient.query<{ locked: boolean }>("SELECT pg_try_advisory_lock($1) AS locked", [LOCK_KEY]);
      if (rows[0]?.locked) {
        const now = new Date();
        await timed("dataSync", () => runDataSync(now));
        await timed("autoStatus", () => runAutoStatus(now));
        await timed("startingSoon", () => runStartingSoon(now));
        await timed("announcements", () => runScheduledAnnouncements(now));
        await timed("telegramDelivery", () => runTelegramDelivery());
        if (Date.now() - lastHealth > e.STREAM_HEALTH_INTERVAL_SECONDS * 1000) {
          lastHealth = Date.now();
          await timed("streamHealth", () => runHealthChecks());
          // stamp verified channels; follow YouTube 24/7 streams that restarted under a new id
          await timed("channelHealth", () => syncChannelHealth());
        }
        // every 10 min: official free broadcasts (YouTube Data API; skipped without YOUTUBE_API_KEY)
        if (e.YOUTUBE_API_KEY && Date.now() - lastDiscovery > 10 * 60 * 1000) {
          lastDiscovery = Date.now();
          await timed("officialBroadcasts", () => discoverOfficialBroadcasts());
        }
        if (Date.now() - lastCleanup > 60 * 60 * 1000) {
          lastCleanup = Date.now();
          await timed("cleanup", () => runCleanup(now));
        }
        // daily: rebuild the logo/photo registry and re-check that every image still loads
        if (Date.now() - lastAssetAudit > 24 * 60 * 60 * 1000) {
          lastAssetAudit = Date.now();
          await timed("assetAudit", () => syncAssetRegistry());
        }
      } else {
        logger.debug("another worker holds the lock; standing by");
      }
    } catch (err) {
      logger.error({ err }, "worker tick failed");
      await lockClient?.end().catch(() => {});
      lockClient = null;
    }
    if (!stopping) timer = setTimeout(tick, e.WORKER_INTERVAL_SECONDS * 1000);
  };

  logger.info({ interval: e.WORKER_INTERVAL_SECONDS, telegram: Boolean(e.TELEGRAM_BOT_TOKEN) }, "worker starting");
  void tick();

  return async () => {
    stopping = true;
    if (timer) clearTimeout(timer);
    await lockClient?.end().catch(() => {});
  };
}
