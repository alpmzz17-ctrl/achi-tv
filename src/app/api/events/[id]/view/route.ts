import { NextResponse } from "next/server";
import { ok, parseBody, route } from "@/server/http";
import { getAuth } from "@/server/auth/session";
import { viewSchema } from "@/server/validation";
import { recordView } from "@/server/streams/playback";
import { anonymousId, ANON_COOKIE } from "@/server/request";
import { randomToken } from "@/server/crypto";
import { prisma } from "@/server/db";

export const POST = route<{ id: string }>(
  async (req, { params }) => {
    const { sourceId } = await parseBody(req, viewSchema);
    const user = await getAuth(req);
    let anon = anonymousId(req);
    const setCookie = !user && !anon;
    if (setCookie) anon = randomToken(18);
    const event = await prisma.event.findFirst({ where: { OR: [{ id: params.id }, { slug: params.id }] }, select: { id: true } });
    const counted = event ? await recordView(event.id, { userId: user?.id, anonymousId: anon }, sourceId) : false;
    const res = ok({ counted }) as NextResponse;
    if (setCookie && anon) res.cookies.set(ANON_COOKIE, anon, { httpOnly: true, sameSite: "lax", path: "/", maxAge: 60 * 60 * 24 * 365 });
    return res;
  },
  { rateLimit: { name: "api:view", limit: 30, windowSeconds: 60 } },
);
