import { env } from "../env";
import { logger } from "../logger";

export type InlineButton = { text: string; url?: string; web_app?: { url: string }; callback_data?: string };

export type SendResult = { ok: true } | { ok: false; error: string; permanent: boolean; retryAfter?: number };

/** Telegram accepts only https URLs (non-local) in buttons. */
export function isButtonUrl(url: string) {
  try {
    const u = new URL(url);
    return u.protocol === "https:" && !["localhost", "127.0.0.1"].includes(u.hostname);
  } catch {
    return false;
  }
}

/** Minimal Bot API client used by the worker (the interactive bot uses grammY). */
export async function sendTelegramMessage(chatId: string | bigint, text: string, buttons: InlineButton[][] = []): Promise<SendResult> {
  const token = env().TELEGRAM_BOT_TOKEN;
  if (!token) return { ok: false, error: "TELEGRAM_BOT_TOKEN not configured", permanent: true };
  const keyboard = buttons.map((row) => row.filter((b) => (b.url ? isButtonUrl(b.url) : b.web_app ? isButtonUrl(b.web_app.url) : true))).filter((r) => r.length);
  try {
    const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        chat_id: chatId.toString(),
        text,
        parse_mode: "HTML",
        link_preview_options: { is_disabled: true },
        ...(keyboard.length ? { reply_markup: { inline_keyboard: keyboard } } : {}),
      }),
      signal: AbortSignal.timeout(10_000),
    });
    const body = (await res.json().catch(() => ({}))) as { ok?: boolean; description?: string; parameters?: { retry_after?: number } };
    if (res.ok && body.ok) return { ok: true };
    const permanent = res.status === 403 || res.status === 400;
    return { ok: false, error: body.description ?? `HTTP ${res.status}`, permanent, retryAfter: body.parameters?.retry_after };
  } catch (err) {
    logger.warn({ err: (err as Error).message }, "telegram send failed");
    return { ok: false, error: (err as Error).message, permanent: false };
  }
}

export function escapeHtml(s: string) {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}
