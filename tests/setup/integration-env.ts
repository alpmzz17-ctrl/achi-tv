import { afterAll } from "vitest";
import { TEST_BOT_TOKEN, TEST_DATABASE_URL, assertTestDatabase } from "./test-db";

assertTestDatabase(TEST_DATABASE_URL);
process.env.DATABASE_URL = TEST_DATABASE_URL;
process.env.APP_URL = "http://localhost:3000";
process.env.LOG_LEVEL = "silent";
process.env.TELEGRAM_BOT_TOKEN = TEST_BOT_TOKEN;
process.env.TELEGRAM_BOT_USERNAME = "achi_test_bot";
process.env.REDIS_URL = "";
process.env.GEO_COUNTRY_HEADER = "x-test-country";

afterAll(async () => {
  const { prisma } = await import("@/server/db");
  await prisma.$disconnect();
});
