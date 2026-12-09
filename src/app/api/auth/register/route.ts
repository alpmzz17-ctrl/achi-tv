import { NextResponse } from "next/server";
import { clientIp, ok, parseBody, route } from "@/server/http";
import { registerSchema } from "@/server/validation";
import { registerWithEmail } from "@/server/services/users";
import { createSession, resolveSession, SESSION_COOKIE, sessionCookieOptions } from "@/server/auth/session";
import { toMeDTO } from "@/server/services/users";
import { requestTimezone } from "@/server/request";

export const POST = route(
  async (req) => {
    const input = await parseBody(req, registerSchema);
    // Time zone detected by the browser (achi_tz cookie, validated); falls back to the default.
    const user = await registerWithEmail({ ...input, timezone: requestTimezone(req) });
    const { token, expiresAt } = await createSession(user.id, { userAgent: req.headers.get("user-agent"), ip: clientIp(req) });
    const auth = await resolveSession(token);
    const res = ok({ user: auth ? toMeDTO(auth) : null }, { status: 201 }) as NextResponse;
    res.cookies.set(SESSION_COOKIE, token, sessionCookieOptions(expiresAt));
    return res;
  },
  { rateLimit: { name: "auth:register", limit: 5, windowSeconds: 600 } },
);
