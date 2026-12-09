import { env, telegramSecretToken } from "@/server/env";
import { logger } from "@/server/logger";
import { configureBot, createBot } from "@/bot/bot";

/**
 * Webhook mode: authenticates the bot, publishes its commands and Mini App menu button and points
 * Telegram at APP_URL/api/telegram/webhook. Idempotent — safe to run on every deploy and on every
 * web instance. Returns a status string; never throws, so a bad token cannot stop the website.
 */
export async function setupTelegramWebhook(): Promise<"not_configured" | "registered" | "failed"> {
  const e = env();
  if (!e.TELEGRAM_BOT_TOKEN || e.TELEGRAM_BOT_MODE !== "webhook") return "not_configured";
  if (!e.TELEGRAM_WEBHOOK_SECRET) {
    logger.error("TELEGRAM_WEBHOOK_SECRET is required in webhook mode — the bot is not registered.");
    return "failed";
  }
  try {
    const bot = createBot(e.TELEGRAM_BOT_TOKEN);
    await bot.init();
    await configureBot(bot).catch((err) => logger.warn({ err: (err as Error).message }, "could not configure commands/menu button"));
    const url = `${e.APP_URL.replace(/\/$/, "")}/api/telegram/webhook`;
    await bot.api.setWebhook(url, { secret_token: telegramSecretToken(), allowed_updates: ["message", "callback_query"], drop_pending_updates: false });
    logger.info({ url, username: bot.botInfo.username }, "telegram webhook registered");
    return "registered";
  } catch (err) {
    logger.error({ err: (err as Error).message }, "telegram webhook registration failed — check TELEGRAM_BOT_TOKEN");
    return "failed";
  }
}
