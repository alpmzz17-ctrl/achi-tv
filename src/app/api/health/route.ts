import { prisma } from "@/server/db";
import { getRedis } from "@/server/redis";

export const dynamic = "force-dynamic";

/** Liveness/readiness probe used by Docker and Nginx. */
export async function GET() {
  const started = Date.now();
  let database = "ok";
  try {
    await prisma.$queryRaw`SELECT 1`;
  } catch {
    database = "unavailable";
  }
  const redis = getRedis();
  const body = {
    status: database === "ok" ? "ok" : "degraded",
    database,
    redis: redis ? redis.status : "not_configured",
    // Presence only — never values.
    telegram: process.env.TELEGRAM_BOT_TOKEN ? { configured: true, mode: process.env.TELEGRAM_BOT_MODE ?? "polling", webhookSecret: Boolean(process.env.TELEGRAM_WEBHOOK_SECRET) } : { configured: false },
    worker: process.env.RUN_WORKER_IN_WEB === "true" ? "embedded" : "external",
    uptimeSeconds: Math.round(process.uptime()),
    latencyMs: Date.now() - started,
  };
  return Response.json(body, { status: database === "ok" ? 200 : 503, headers: { "cache-control": "no-store" } });
}
