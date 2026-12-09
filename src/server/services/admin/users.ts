import type { z } from "zod";
import { prisma } from "../../db";
import { Errors } from "../../http";
import type { Prisma } from "@/generated/prisma/client";
import { hasPermission } from "../../auth/rbac";
import { destroyAllSessions, type AuthUser } from "../../auth/session";
import type { adminUserUpdate } from "../../validation";
import { audit } from "../audit";

function toAdminUser(u: Prisma.UserGetPayload<{ include: { role: true } }>) {
  return {
    id: u.id,
    email: u.email,
    displayName: u.displayName,
    avatarUrl: u.avatarUrl,
    telegramId: u.telegramId?.toString() ?? null,
    telegramUsername: u.telegramUsername,
    locale: u.locale,
    timezone: u.timezone,
    status: u.status,
    suspendedAt: u.suspendedAt?.toISOString() ?? null,
    suspendReason: u.suspendReason,
    role: u.role.name,
    lastSeenAt: u.lastSeenAt?.toISOString() ?? null,
    createdAt: u.createdAt.toISOString(),
  };
}

export async function listUsers(q: { q?: string; role?: string; status?: "ACTIVE" | "SUSPENDED"; page: number; pageSize: number }) {
  const term = q.q?.trim();
  const tgId = term && /^\d{3,20}$/.test(term) ? BigInt(term) : null;
  const where: Prisma.UserWhereInput = {
    ...(q.status ? { status: q.status } : {}),
    ...(q.role ? { role: { name: q.role } } : {}),
    ...(term
      ? {
          OR: [
            { displayName: { contains: term, mode: "insensitive" } },
            { email: { contains: term, mode: "insensitive" } },
            { telegramUsername: { contains: term.replace(/^@/, ""), mode: "insensitive" } },
            ...(tgId ? [{ telegramId: tgId }] : []),
          ],
        }
      : {}),
  };
  const [rows, total] = await prisma.$transaction([
    prisma.user.findMany({ where, include: { role: true }, orderBy: { createdAt: "desc" }, skip: (q.page - 1) * q.pageSize, take: q.pageSize }),
    prisma.user.count({ where }),
  ]);
  return { items: rows.map(toAdminUser), total };
}

export async function getUserDetail(id: string) {
  const u = await prisma.user.findUnique({ where: { id }, include: { role: true } });
  if (!u) throw Errors.notFound("User not found");
  const [favorites, views, sessions, activity, notifications] = await Promise.all([
    prisma.favorite.count({ where: { userId: id } }),
    prisma.viewHistory.findMany({ where: { userId: id }, orderBy: { startedAt: "desc" }, take: 20, include: { event: { select: { title: true, slug: true } } } }),
    prisma.session.findMany({ where: { userId: id }, orderBy: { lastUsedAt: "desc" }, take: 10, select: { id: true, createdAt: true, lastUsedAt: true, userAgent: true, expiresAt: true } }),
    prisma.adminActivity.findMany({ where: { OR: [{ actorId: id }, { entityType: "User", entityId: id }] }, orderBy: { createdAt: "desc" }, take: 20 }),
    prisma.notification.count({ where: { userId: id } }),
  ]);
  return {
    ...toAdminUser(u),
    stats: { favorites, notifications },
    views: views.map((v) => ({ id: v.id, startedAt: v.startedAt.toISOString(), event: v.event })),
    sessions: sessions.map((s) => ({ ...s, createdAt: s.createdAt.toISOString(), lastUsedAt: s.lastUsedAt.toISOString(), expiresAt: s.expiresAt.toISOString() })),
    activity: activity.map((a) => ({ id: a.id, action: a.action, summary: a.summary, createdAt: a.createdAt.toISOString() })),
  };
}

export async function updateUser(id: string, patch: z.infer<typeof adminUserUpdate>, actor: AuthUser, ip: string | null) {
  const target = await prisma.user.findUnique({ where: { id }, include: { role: true } });
  if (!target) throw Errors.notFound("User not found");
  if (target.id === actor.id && (patch.status === "SUSPENDED" || (patch.role && patch.role !== target.role.name))) {
    throw Errors.forbidden("You cannot suspend yourself or change your own role");
  }
  const actorIsSuper = hasPermission(actor.permissions, "roles:manage");
  if (target.role.permissions.includes("*") && !actorIsSuper) throw Errors.forbidden("Only a super administrator can modify a super administrator");

  const data: Prisma.UserUpdateInput = {};
  if (patch.role && patch.role !== target.role.name) {
    if (!hasPermission(actor.permissions, "roles:manage") && !["USER", "EDITOR"].includes(patch.role)) {
      throw Errors.forbidden("Only a super administrator can grant administrator roles");
    }
    const role = await prisma.role.findUnique({ where: { name: patch.role } });
    if (!role) throw Errors.unprocessable("Unknown role");
    data.role = { connect: { id: role.id } };
  }
  if (patch.status && patch.status !== target.status) {
    data.status = patch.status;
    data.suspendedAt = patch.status === "SUSPENDED" ? new Date() : null;
    data.suspendReason = patch.status === "SUSPENDED" ? (patch.suspendReason ?? null) : null;
  }
  const updated = await prisma.user.update({ where: { id }, data, include: { role: true } });
  if (patch.status === "SUSPENDED") await destroyAllSessions(id);
  await audit({
    actorId: actor.id,
    action: patch.status === "SUSPENDED" ? "user.suspend" : patch.status === "ACTIVE" ? "user.restore" : "user.update",
    entityType: "User",
    entityId: id,
    summary: updated.displayName,
    metadata: { role: patch.role, status: patch.status, reason: patch.suspendReason },
    ip,
  });
  return toAdminUser(updated);
}

export async function listRoles() {
  const roles = await prisma.role.findMany({ include: { _count: { select: { users: true } } }, orderBy: { name: "asc" } });
  return roles.map((r) => ({ id: r.id, name: r.name, label: r.label, permissions: r.permissions, isSystem: r.isSystem, userCount: r._count.users }));
}
