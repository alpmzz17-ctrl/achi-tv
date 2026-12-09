/**
 * Local development PostgreSQL without Docker.
 * Starts a real PostgreSQL 18 server (embedded-postgres binaries) on port 54329 with
 * databases `achi_tv` (development) and `achi_tv_test` (integration tests).
 *
 *   npm run db:dev        # keep this terminal open
 *
 * In production use the PostgreSQL service from docker-compose.yml or a managed database.
 */
import EmbeddedPostgres from "embedded-postgres";
import { existsSync } from "node:fs";
import { join } from "node:path";

const databaseDir = join(process.cwd(), ".dev-postgres");
const port = Number(process.env.DEV_DB_PORT ?? 54329);

const pg = new EmbeddedPostgres({
  databaseDir,
  user: "achi",
  password: "achi",
  port,
  persistent: true,
  // UTF-8 regardless of the OS code page (Windows would otherwise default to WIN1252)
  initdbFlags: ["--encoding=UTF8", "--locale=C"],
  onLog: () => {},
});

async function main() {
  if (!existsSync(join(databaseDir, "PG_VERSION"))) {
    console.log("Initialising development cluster in .dev-postgres …");
    await pg.initialise();
  }
  await pg.start();
  for (const db of ["achi_tv", "achi_tv_test"]) {
    try {
      await pg.createDatabase(db);
      console.log(`Created database ${db}`);
    } catch {
      /* already exists */
    }
  }
  console.log(`PostgreSQL ready: postgresql://achi:achi@localhost:${port}/achi_tv  (Ctrl+C to stop)`);
}

async function shutdown() {
  console.log("\nStopping PostgreSQL …");
  await pg.stop().catch(() => {});
  process.exit(0);
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);

main().catch(async (err) => {
  console.error(err);
  await pg.stop().catch(() => {});
  process.exit(1);
});

// keep process alive
setInterval(() => {}, 1 << 30);
