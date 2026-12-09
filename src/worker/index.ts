/**
 * ACHİ TV background worker (standalone process).
 *   npm run worker
 * The same loop can run inside the web app instead (RUN_WORKER_IN_WEB=true); a PostgreSQL
 * advisory lock guarantees only one runner is active, so both can coexist without duplicates.
 */
import "dotenv/config";
process.env.ACHI_SERVICE ??= "worker";
import { logger } from "@/server/logger";
import { prisma } from "@/server/db";
import { startWorkerLoop } from "./runner";

async function main() {
  const stop = await startWorkerLoop();
  const shutdown = async () => {
    logger.info("worker stopping");
    await stop();
    await prisma.$disconnect().catch(() => {});
    process.exit(0);
  };
  process.once("SIGINT", shutdown);
  process.once("SIGTERM", shutdown);
}

main().catch((err) => {
  logger.error({ err }, "worker crashed");
  process.exit(1);
});
