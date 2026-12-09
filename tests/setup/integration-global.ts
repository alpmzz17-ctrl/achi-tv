/**
 * Prepares the integration database once per run: drops the public schema, applies the
 * Prisma migrations and seeds reference data (roles, sports, pages, settings).
 * Requires PostgreSQL — `npm run db:dev` locally, or TEST_DATABASE_URL in CI.
 */
import { execSync } from "node:child_process";
import pg from "pg";
import { TEST_DATABASE_URL, assertTestDatabase } from "./test-db";

export default async function setup() {
  assertTestDatabase(TEST_DATABASE_URL);
  const client = new pg.Client({ connectionString: TEST_DATABASE_URL });
  try {
    await client.connect();
  } catch (err) {
    throw new Error(`Cannot reach the test database at ${new URL(TEST_DATABASE_URL).host}. Start it with \`npm run db:dev\` or set TEST_DATABASE_URL. (${(err as Error).message})`);
  }
  await client.query("DROP SCHEMA IF EXISTS public CASCADE; CREATE SCHEMA public;");
  await client.end();

  const env = { ...process.env, DATABASE_URL: TEST_DATABASE_URL, NODE_ENV: "test", LOG_LEVEL: "silent" } as NodeJS.ProcessEnv;
  execSync("npx prisma migrate deploy", { env, stdio: "pipe" });
  execSync("npx tsx prisma/seed.ts", { env, stdio: "pipe" });
}
