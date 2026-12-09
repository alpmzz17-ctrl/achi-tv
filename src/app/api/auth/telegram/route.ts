import { NextResponse } from "next/server";
import { clientIp, Errors, ok, parseBody, route } from "@/server/http";
import { env } from "@/server/env";
import { telegramAuthSchema } from "@/server/validation";
import { validateInitData, validateLoginWidget } from "@/server/auth/telegram";
import { createSession, resolveSession, SESSION_COOKIE, sessionCookieOptions } from "@/server/auth/session";
import { toMeDTO, upsertTelegramUser } from "@/server/services/users";

/**
 * Telegram sign-in. Accepts either Mini App `initData` or Login Widget data and verifies the
 * HMAC signature with the bot token on the server. Client-supplied identity is never trusted.
 * Returns the session token too, so the Mini App can use it as a Bearer token where cookies
 * are unavailable (Telegram Web embeds the app in a third-party iframe).
 */
export const POST = route(
  async (req) => {
    const botToken = env().TELEGRAM_BOT_TOKEN;
    if (!botToken) throw Errors.unavailable("Telegram authentication is not configured on this server");
    const body = await parseBody(req, telegramAuthSchema);
    const result =
      "initData" in body
        ? validateInitData(body.initData, botToken)
        : validateLoginWidget(Object.fromEntries(Object.entries(body.widget).map(([k, v]) => [k, String(v)])), botToken);
    if (!result.ok) throw Errors.unauthorized(`Telegram data rejected (${result.reason})`);

    const user = await upsertTelegramUser(result.user);
    if (user.status !== "ACTIVE") throw Errors.forbidden("This account is suspended");
    const { token, expiresAt } = await createSession(user.id, { userAgent: req.headers.get("user-agent"), ip: clientIp(req) });
    const auth = await resolveSession(token);
    const res = ok({ user: auth ? toMeDTO(auth) : null, token, expiresAt: expiresAt.toISOString(), startParam: result.startParam ?? null }) as NextResponse;
    res.cookies.set(SESSION_COOKIE, token, sessionCookieOptions(expiresAt));
    return res;
  },
  { rateLimit: { name: "auth:telegram", limit: 30, windowSeconds: 300 } },
);
