import { NextResponse } from "next/server";
import { ok, route } from "@/server/http";
import { destroySession, SESSION_COOKIE, tokenFromRequest } from "@/server/auth/session";

export const POST = route(async (req) => {
  await destroySession(tokenFromRequest(req));
  const res = ok({ loggedOut: true }) as NextResponse;
  res.cookies.set(SESSION_COOKIE, "", { httpOnly: true, path: "/", expires: new Date(0), sameSite: "lax" });
  return res;
});
