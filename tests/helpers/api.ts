import { NextRequest } from "next/server";
import { prisma } from "@/server/db";
import { createSession } from "@/server/auth/session";
import { encrypt } from "@/server/crypto";
import { zonedLocalToUtc } from "@/lib/format";

const BASE = "http://localhost:3000";
let ipCounter = 0;
let seq = 0;
export const uid = () => `${Date.now().toString(36)}${(seq++).toString(36)}`;

type Handler<P> = (req: NextRequest, ctx: { params: Promise<P> }) => Promise<Response>;

/**
 * Invokes a Next.js route handler directly with a real NextRequest.
 * Each call gets a distinct client IP so rate limits only apply when a test pins `ip`.
 */
export async function call<P extends Record<string, string> = Record<string, string>>(
  handler: Handler<P>,
  opts: { method?: string; path?: string; body?: unknown; token?: string; bearer?: string; params?: P; headers?: Record<string, string>; origin?: string | null; ip?: string } = {},
) {
  const headers = new Headers(opts.headers);
  const method = opts.method ?? (opts.body !== undefined ? "POST" : "GET");
  if (opts.body !== undefined) headers.set("content-type", "application/json");
  if (opts.token) headers.set("cookie", `achi_session=${opts.token}`);
  if (opts.bearer) headers.set("authorization", `Bearer ${opts.bearer}`);
  if (opts.origin !== null && !["GET", "HEAD"].includes(method)) headers.set("origin", opts.origin ?? BASE);
  headers.set("x-real-ip", opts.ip ?? `10.${Math.floor(ipCounter / 65_000) % 250}.${Math.floor(ipCounter / 250) % 250}.${ipCounter++ % 250}`);
  const req = new NextRequest(new URL(opts.path ?? "/", BASE), { method, headers, body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined });
  const res = await handler(req, { params: Promise.resolve((opts.params ?? {}) as P) });
  const json = (await res.json().catch(() => null)) as { ok: boolean; data?: any; meta?: any; error?: { code: string; message: string; details?: any } } | null; // eslint-disable-line @typescript-eslint/no-explicit-any
  return { status: res.status, json, res };
}

export async function makeUser(role: "USER" | "EDITOR" | "ADMIN" | "SUPER_ADMIN" = "USER", data: { telegramId?: bigint; locale?: string; email?: string | null } = {}) {
  const r = await prisma.role.findUniqueOrThrow({ where: { name: role } });
  const id = uid();
  const user = await prisma.user.create({
    data: {
      email: data.email === null ? null : (data.email ?? `${role.toLowerCase()}-${id}@example.test`),
      displayName: `Test ${role} ${id}`,
      roleId: r.id,
      telegramId: data.telegramId ?? null,
      locale: data.locale ?? "en",
      timezone: "Asia/Tashkent",
    },
  });
  const { token } = await createSession(user.id);
  return { user, token };
}

export async function sportId(slug = "football") {
  return (await prisma.sportCategory.findUniqueOrThrow({ where: { slug } })).id;
}

export async function makeTeam(name = `Team ${uid()}`, sport = "football") {
  return prisma.team.create({ data: { name, slug: `team-${uid()}`, sportId: await sportId(sport) } });
}

/** A licensed (or unlicensed) public HLS source pointing at a placeholder upstream. */
export async function makeSource(opts: { licensed?: boolean; enabled?: boolean; territories?: string[]; url?: string } = {}) {
  const url = opts.url ?? `https://licensed-cdn.example.test/live/${uid()}/master.m3u8`;
  return prisma.streamSource.create({
    data: {
      name: `Source ${uid()}`,
      providerName: "Licensed Provider Ltd",
      kind: "HLS_PUBLIC",
      encryptedUrl: encrypt(url),
      host: new URL(url).host,
      isEnabled: opts.enabled ?? true,
      ...(opts.licensed === false
        ? {}
        : { licenses: { create: { licensor: "Rights Holder", reference: `LIC-${uid()}`, territories: opts.territories ?? ["WORLD"], validFrom: new Date(Date.now() - 86_400_000) } } }),
    },
  });
}

/** Creates an event directly (bypassing the admin API) for read-side tests. */
export async function makeEvent(opts: { status?: "SCHEDULED" | "LIVE" | "FINISHED" | "CANCELLED" | "POSTPONED"; published?: boolean; startsAt?: Date; sourceIds?: string[]; teamIds?: string[]; sport?: string; title?: string } = {}) {
  const id = uid();
  return prisma.event.create({
    data: {
      title: opts.title ?? `Integration Event ${id}`,
      slug: `integration-event-${id}`,
      sportId: await sportId(opts.sport),
      startsAt: opts.startsAt ?? new Date(Date.now() + 3 * 3600_000),
      status: opts.status ?? "SCHEDULED",
      isPublished: opts.published ?? true,
      publishedAt: opts.published === false ? null : new Date(),
      autoStatus: false,
      streams: { create: (opts.sourceIds ?? []).map((sourceId, i) => ({ sourceId, priority: i })) },
      participants: { create: (opts.teamIds ?? []).map((teamId, i) => ({ side: i === 0 ? ("HOME" as const) : ("AWAY" as const), teamId })) },
    },
  });
}

/** Valid admin API payload for an event starting tomorrow at 20:00 Tashkent time. */
export async function eventPayload(overrides: Record<string, unknown> = {}) {
  const tomorrow = new Date(Date.now() + 86_400_000).toISOString().slice(0, 10);
  return {
    title: `Admin API Event ${uid()}`,
    sportId: await sportId(),
    startDate: tomorrow,
    startTime: "20:00",
    timezone: "Asia/Tashkent",
    durationMinutes: 120,
    participants: [
      { side: "HOME", displayName: "Home FC" },
      { side: "AWAY", displayName: "Away FC" },
    ],
    ...overrides,
  };
}

export const expectedStartsAt = (date: string, time: string, tz: string) => zonedLocalToUtc(`${date}T${time}`, tz).toISOString();
