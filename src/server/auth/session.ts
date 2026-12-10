import type { NextRequest } from "next/server";
import { prisma } from "../db";
import { env } from "../env";
import { randomToken, sha256 } from "../crypto";
import { Errors } from "../http";
import { hasPermission, type Permission } from "./rbac";

export const SESSION_COOKIE = "achi_session";
const SESSION_TTL_DAYS = 30;
const TOUCH_INTERVAL_MS = 10 * 60 * 1000;

export type AuthUser = {
  id: string;
  email: string | null;
  displayName: string;
  avatarUrl: string | null;
  telegramId: string | null;
  telegramUsername: string | null;
  locale: string;
  adminLocale: string | null;
  timezone: string;
  role: string;
  permissions: string[];
  sessionId: string;
};

export async function createSession(userId: string, meta: { userAgent?: string | null; ip?: string | null } = {}) {
  const token = randomToken(32);
  const expiresAt = new Date(Date.now() + SESSION_TTL_DAYS * 24 * 60 * 60 * 1000);
  await prisma.session.create({
    data: {
      tokenHash: sha256(token),
      userId,
      expiresAt,
      userAgent: meta.userAgent?.slice(0, 300) ?? null,
      ip: meta.ip ?? null,
    },
  });
  await prisma.user.update({ where: { id: userId }, data: { lastSeenAt: new Date() } });
  return { token, expiresAt };
}

export function sessionCookieOptions(expiresAt: Date) {
  const secure = env().APP_URL.startsWith("https://");
  return {
    httpOnly: true,
    secure,
    sameSite: "lax" as const,
    path: "/",
    expires: expiresAt,
  };
}

export async function resolveSession(token: string | undefined | null): Promise<AuthUser | null> {
  if (!token || token.length < 20 || token.length > 200) return null;
  const session = await prisma.session.findUnique({
    where: { tokenHash: sha256(token) },
    include: { user: { include: { role: true } } },
  });
  if (!session) return null;
  if (session.expiresAt.getTime() < Date.now()) {
    await prisma.session.delete({ where: { id: session.id } }).catch(() => {});
    return null;
  }
  const { user } = session;
  if (user.status !== "ACTIVE") return null;

  if (Date.now() - session.lastUsedAt.getTime() > TOUCH_INTERVAL_MS) {
    const now = new Date();
    await prisma
      .$transaction([
        prisma.session.update({ where: { id: session.id }, data: { lastUsedAt: now } }),
        prisma.user.update({ where: { id: user.id }, data: { lastSeenAt: now } }),
      ])
      .catch(() => {});
  }

  return {
    id: user.id,
    email: user.email,
    displayName: user.displayName,
    avatarUrl: user.avatarUrl,
    telegramId: user.telegramId?.toString() ?? null,
    telegramUsername: user.telegramUsername,
    locale: user.locale,
    adminLocale: user.adminLocale,
    timezone: user.timezone,
    role: user.role.name,
    permissions: user.role.permissions,
    sessionId: session.id,
  };
}

export function tokenFromRequest(req: Request | NextRequest): string | null {
  const auth = req.headers.get("authorization");
  if (auth?.startsWith("Bearer ")) return auth.slice(7).trim();
  const cookieHeader = req.headers.get("cookie");
  if (!cookieHeader) return null;
  for (const part of cookieHeader.split(";")) {
    const [k, ...v] = part.trim().split("=");
    if (k === SESSION_COOKIE) return decodeURIComponent(v.join("="));
  }
  return null;
}

export async function getAuth(req: Request | NextRequest): Promise<AuthUser | null> {
  return resolveSession(tokenFromRequest(req));
}

export async function requireUser(req: Request | NextRequest): Promise<AuthUser> {
  const user = await getAuth(req);
  if (!user) throw Errors.unauthorized();
  return user;
}

export async function requirePermission(req: Request | NextRequest, permission: Permission): Promise<AuthUser> {
  const user = await requireUser(req);
  if (!hasPermission(user.permissions, permission)) throw Errors.forbidden();
  return user;
}

export async function destroySession(token: string | null) {
  if (!token) return;
  await prisma.session.deleteMany({ where: { tokenHash: sha256(token) } });
}

export async function destroyAllSessions(userId: string) {
  await prisma.session.deleteMany({ where: { userId } });
}
