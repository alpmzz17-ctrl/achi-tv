import { webhookCallback, type Bot } from "grammy";
import { env, telegramSecretToken } from "@/server/env";
import { safeEqual } from "@/server/crypto";
import { createBot, type BotContext } from "@/bot/bot";

export const dynamic = "force-dynamic";

let bot: Bot<BotContext> | null = null;
let handler: ((req: Request) => Promise<Response>) | null = null;

/** Telegram webhook (TELEGRAM_BOT_MODE=webhook). Requests must carry the configured secret token. */
export async function POST(req: Request) {
  const e = env();
  if (!e.TELEGRAM_BOT_TOKEN || e.TELEGRAM_BOT_MODE !== "webhook") return new Response("Not found", { status: 404 });
  const secret = req.headers.get("x-telegram-bot-api-secret-token") ?? "";
  const expected = telegramSecretToken();
  if (!expected || !safeEqual(secret, expected)) return new Response("Forbidden", { status: 403 });
  bot ??= createBot(e.TELEGRAM_BOT_TOKEN);
  handler ??= webhookCallback(bot, "std/http", { secretToken: expected });
  return handler(req);
}
