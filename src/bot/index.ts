/**
 * ACHİ TV Telegram bot process.
 *   npm run bot
 * TELEGRAM_BOT_MODE=polling  → long polling (single instance, no public URL needed)
 * TELEGRAM_BOT_MODE=webhook  → registers APP_URL/api/telegram/webhook; updates are handled by the web app
 */
import "dotenv/config";
process.env.ACHI_SERVICE ??= "bot";
import { env } from "@/server/env";
import { logger } from "@/server/logger";
import { setupTelegramWebhook } from "@/server/telegram-setup";
import { configureBot, createBot } from "./bot";

async function main() {
  const e = env();
  if (!e.TELEGRAM_BOT_TOKEN) {
    logger.error("TELEGRAM_BOT_TOKEN is not set — the bot cannot start. See README › Telegram.");
    process.exit(1);
  }
  if (e.TELEGRAM_BOT_MODE === "webhook") {
    // The web app processes updates; this just (re-)registers the webhook and exits.
    const status = await setupTelegramWebhook();
    process.exit(status === "registered" ? 0 : 1);
  }

  const bot = createBot(e.TELEGRAM_BOT_TOKEN);
  await bot.init();
  logger.info({ username: bot.botInfo.username }, "bot authenticated");
  await configureBot(bot).catch((err) => logger.warn({ err: (err as Error).message }, "could not configure commands/menu button"));

  await bot.api.deleteWebhook();
  const stop = async () => {
    logger.info("stopping bot");
    await bot.stop();
    process.exit(0);
  };
  process.once("SIGINT", stop);
  process.once("SIGTERM", stop);
  logger.info("bot started (long polling)");
  await bot.start({ allowed_updates: ["message", "callback_query"], drop_pending_updates: false });
}

main().catch((err) => {
  logger.error({ err }, "bot crashed");
  process.exit(1);
});
