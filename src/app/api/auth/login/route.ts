import { NextResponse } from "next/server";
import { clientIp, ok, parseBody, route } from "@/server/http";
import { loginSchema } from "@/server/validation";
import { loginWithEmail, toMeDTO } from "@/server/services/users";
import { createSession, resolveSession, SESSION_COOKIE, sessionCookieOptions } from "@/server/auth/session";

export const POST = route(
  async (req) => {
    const { email, password } = await parseBody(req, loginSchema);
    const user = await loginWithEmail(email, password);
    const { token, expiresAt } = await createSession(user.id, { userAgent: req.headers.get("user-agent"), ip: clientIp(req) });
    const auth = await resolveSession(token);
    const res = ok({ user: auth ? toMeDTO(auth) : null }) as NextResponse;
    res.cookies.set(SESSION_COOKIE, token, sessionCookieOptions(expiresAt));
    return res;
  },
  { rateLimit: { name: "auth:login", limit: 10, windowSeconds: 300 } },
);
