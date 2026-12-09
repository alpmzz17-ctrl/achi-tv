import { ok, route, Errors } from "@/server/http";
import { env } from "@/server/env";
import { requireUser } from "@/server/auth/session";
import { createTelegramLinkToken } from "@/server/services/users";

/** Creates a one-time deep link (t.me/<bot>?start=link_<token>) to connect Telegram to this account. */
export const POST = route(
  async (req) => {
    const user = await requireUser(req);
    const username = env().TELEGRAM_BOT_USERNAME;
    if (!env().TELEGRAM_BOT_TOKEN || !username) throw Errors.unavailable("Telegram integration is not configured");
    const token = await createTelegramLinkToken(user.id);
    return ok({ url: `https://t.me/${username}?start=link_${token}`, expiresInSeconds: 900 });
  },
  { rateLimit: { name: "auth:tglink", limit: 10, windowSeconds: 600 } },
);
