import { prisma } from "../db";
import { env } from "../env";
import { Errors } from "../http";
import { randomToken, sha256 } from "../crypto";
import { burnPasswordCheck, hashPassword, verifyPassword } from "../auth/password";
import type { TelegramUser } from "../auth/telegram";
import { normalizeLocale } from "@/lib/i18n/config";
import { safeTimeZone } from "@/lib/format";
import type { MeDTO } from "@/lib/types";
import type { AuthUser } from "../auth/session";

export async function defaultRoleId() {
  const role = await prisma.role.upsert({
    where: { name: "USER" },
    create: { name: "USER", label: "User", permissions: [], isSystem: true },
    update: {},
  });
  return role.id;
}

export async function registerWithEmail(input: { email: string; password: string; displayName: string; locale?: string; timezone?: string }) {
  const email = input.email.trim().toLowerCase();
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) throw Errors.conflict("An account with this email already exists");
  return prisma.user.create({
    data: {
      email,
      passwordHash: await hashPassword(input.password),
      displayName: input.displayName.trim(),
      locale: normalizeLocale(input.locale, env().DEFAULT_LOCALE),
      timezone: input.timezone ?? env().DEFAULT_TIMEZONE,
      roleId: await defaultRoleId(),
    },
  });
}

export async function loginWithEmail(emailRaw: string, password: string) {
  const email = emailRaw.trim().toLowerCase();
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user || !user.passwordHash) {
    await burnPasswordCheck(password);
    throw Errors.unauthorized("Invalid email or password");
  }
  const valid = await verifyPassword(user.passwordHash, password);
  if (!valid) throw Errors.unauthorized("Invalid email or password");
  if (user.status !== "ACTIVE") throw Errors.forbidden("This account is suspended");
  return user;
}

function telegramDisplayName(tg: TelegramUser) {
  return [tg.first_name, tg.last_name].filter(Boolean).join(" ").trim() || (tg.username ? `@${tg.username}` : `Telegram ${tg.id}`);
}

/** Finds or creates the user for a verified Telegram identity and keeps profile fields in sync. */
export async function upsertTelegramUser(tg: TelegramUser) {
  const telegramId = BigInt(tg.id);
  const existing = await prisma.user.findUnique({ where: { telegramId } });
  if (existing) {
    return prisma.user.update({
      where: { id: existing.id },
      data: {
        telegramUsername: tg.username ?? existing.telegramUsername,
        avatarUrl: existing.avatarUrl ?? tg.photo_url ?? null,
        lastSeenAt: new Date(),
      },
    });
  }
  return prisma.user.create({
    data: {
      telegramId,
      telegramUsername: tg.username ?? null,
      displayName: telegramDisplayName(tg),
      avatarUrl: tg.photo_url ?? null,
      locale: normalizeLocale(tg.language_code, env().DEFAULT_LOCALE),
      timezone: env().DEFAULT_TIMEZONE,
      roleId: await defaultRoleId(),
      lastSeenAt: new Date(),
    },
  });
}

/** Creates a one-time token for linking the current account via the bot (/start link_<token>). */
export async function createTelegramLinkToken(userId: string) {
  const token = randomToken(18);
  await prisma.telegramLinkToken.create({ data: { userId, tokenHash: sha256(token), expiresAt: new Date(Date.now() + 15 * 60 * 1000) } });
  return token;
}

/**
 * Consumes a link token from the bot. If the Telegram identity already belongs to another
 * (Telegram-only) account, that account's data is merged into the web account.
 */
export async function consumeTelegramLinkToken(token: string, tg: TelegramUser) {
  const row = await prisma.telegramLinkToken.findUnique({ where: { tokenHash: sha256(token) } });
  if (!row || row.usedAt || row.expiresAt.getTime() < Date.now()) return { ok: false as const, reason: "invalid" };
  const telegramId = BigInt(tg.id);
  return prisma.$transaction(async (tx) => {
    await tx.telegramLinkToken.update({ where: { id: row.id }, data: { usedAt: new Date() } });
    const other = await tx.user.findUnique({ where: { telegramId } });
    if (other && other.id !== row.userId) {
      if (other.email) return { ok: false as const, reason: "already_linked" };
      // merge the bot-only account into the web account
      const favs = await tx.favorite.findMany({ where: { userId: other.id } });
      if (favs.length) {
        await tx.favorite.createMany({ data: favs.map(({ id: _id, userId: _u, createdAt: _c, ...rest }) => ({ ...rest, userId: row.userId })), skipDuplicates: true });
        await tx.favorite.deleteMany({ where: { userId: other.id } });
      }
      const subs = await tx.notificationSubscription.findMany({ where: { userId: other.id } });
      if (subs.length) {
        await tx.notificationSubscription.createMany({ data: subs.map(({ id: _id, userId: _u, createdAt: _c, ...rest }) => ({ ...rest, userId: row.userId })), skipDuplicates: true });
        await tx.notificationSubscription.deleteMany({ where: { userId: other.id } });
      }
      await tx.user.update({ where: { id: other.id }, data: { telegramId: null, status: "SUSPENDED", suspendReason: `merged into ${row.userId}` } });
    }
    const user = await tx.user.update({ where: { id: row.userId }, data: { telegramId, telegramUsername: tg.username ?? null } });
    return { ok: true as const, user };
  });
}

export function toMeDTO(u: AuthUser): MeDTO {
  return {
    id: u.id,
    email: u.email,
    displayName: u.displayName,
    avatarUrl: u.avatarUrl,
    telegramId: u.telegramId,
    telegramUsername: u.telegramUsername,
    locale: u.locale,
    timezone: u.timezone,
    role: u.role,
    permissions: u.permissions,
  };
}

export async function updateProfile(userId: string, patch: { displayName?: string; locale?: string; timezone?: string; avatarUrl?: string | null }) {
  return prisma.user.update({
    where: { id: userId },
    data: {
      ...(patch.displayName !== undefined ? { displayName: patch.displayName.trim() } : {}),
      ...(patch.locale !== undefined ? { locale: normalizeLocale(patch.locale) } : {}),
      ...(patch.timezone !== undefined ? { timezone: safeTimeZone(patch.timezone) } : {}),
      ...(patch.avatarUrl !== undefined ? { avatarUrl: patch.avatarUrl } : {}),
    },
  });
}
