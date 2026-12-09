import type { z } from "zod";
import { prisma } from "../../db";
import { Errors } from "../../http";
import type { announcementInput } from "../../validation";
import { audit } from "../audit";
import { fanOutAnnouncement, refreshAnnouncementStats } from "../notifications";

type Actor = { id: string; ip?: string | null };

export async function listAnnouncements() {
  const rows = await prisma.announcement.findMany({
    orderBy: { createdAt: "desc" },
    take: 100,
    include: { audienceSport: { select: { slug: true, names: true } }, event: { select: { id: true, title: true } }, createdBy: { select: { displayName: true } } },
  });
  return rows.map((a) => ({
    id: a.id,
    title: a.title,
    body: a.body,
    linkUrl: a.linkUrl,
    locale: a.locale,
    audienceSport: a.audienceSport,
    event: a.event,
    status: a.status,
    scheduledAt: a.scheduledAt?.toISOString() ?? null,
    sentAt: a.sentAt?.toISOString() ?? null,
    recipientCount: a.recipientCount,
    sentCount: a.sentCount,
    failedCount: a.failedCount,
    createdBy: a.createdBy?.displayName ?? null,
    createdAt: a.createdAt.toISOString(),
  }));
}

/**
 * Creates an announcement. `sendNow` fans out immediately (in-app rows + queued Telegram
 * deliveries); `scheduledAt` hands it to the worker; otherwise it stays a draft.
 */
export async function createAnnouncement(input: z.infer<typeof announcementInput>, actor: Actor) {
  if (input.eventId && !(await prisma.event.count({ where: { id: input.eventId, deletedAt: null } }))) throw Errors.unprocessable("Unknown event");
  if (input.audienceSportId && !(await prisma.sportCategory.count({ where: { id: input.audienceSportId } }))) throw Errors.unprocessable("Unknown sport");
  if (!input.sendNow && input.scheduledAt && input.scheduledAt.getTime() < Date.now() - 60_000) throw Errors.unprocessable("Scheduled time is in the past");

  const status = input.sendNow ? "SENDING" : input.scheduledAt ? "SCHEDULED" : "DRAFT";
  const a = await prisma.announcement.create({
    data: {
      title: input.title,
      body: input.body,
      linkUrl: input.linkUrl ?? null,
      locale: input.locale ?? null,
      audienceSportId: input.audienceSportId ?? null,
      eventId: input.eventId ?? null,
      scheduledAt: input.sendNow ? new Date() : (input.scheduledAt ?? null),
      status,
      createdById: actor.id,
    },
  });
  await audit({ actorId: actor.id, action: `announcement.${status.toLowerCase()}`, entityType: "Announcement", entityId: a.id, summary: a.title, ip: actor.ip });
  if (input.sendNow) await dispatchAnnouncement(a.id);
  return a;
}

/** Idempotent dispatch: fan-out rows are de-duplicated per user, so a retry never double-sends. */
export async function dispatchAnnouncement(id: string) {
  // claim: only one worker/request may move it to SENDING→fan-out
  const claimed = await prisma.announcement.updateMany({ where: { id, status: { in: ["SCHEDULED", "SENDING", "DRAFT"] } }, data: { status: "SENDING" } });
  if (claimed.count === 0) return { recipients: 0 };
  try {
    const r = await fanOutAnnouncement(id);
    await refreshAnnouncementStats(id);
    return r;
  } catch (err) {
    await prisma.announcement.update({ where: { id }, data: { status: "FAILED" } });
    throw err;
  }
}

export async function sendAnnouncementNow(id: string, actor: Actor) {
  const a = await prisma.announcement.findUnique({ where: { id } });
  if (!a) throw Errors.notFound("Announcement not found");
  if (!["DRAFT", "SCHEDULED", "FAILED"].includes(a.status)) throw Errors.conflict(`Announcement is already ${a.status.toLowerCase()}`);
  if (a.status === "FAILED") await prisma.announcement.update({ where: { id }, data: { status: "SCHEDULED" } });
  await audit({ actorId: actor.id, action: "announcement.send", entityType: "Announcement", entityId: id, summary: a.title, ip: actor.ip });
  return dispatchAnnouncement(id);
}

export async function cancelAnnouncement(id: string, actor: Actor) {
  const res = await prisma.announcement.updateMany({ where: { id, status: { in: ["DRAFT", "SCHEDULED"] } }, data: { status: "CANCELLED" } });
  if (res.count === 0) throw Errors.conflict("Only drafts and scheduled announcements can be cancelled");
  await audit({ actorId: actor.id, action: "announcement.cancel", entityType: "Announcement", entityId: id, ip: actor.ip });
}

export async function deliveryOverview() {
  const since = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
  const groups = await prisma.notification.groupBy({ by: ["type", "telegramStatus"], where: { createdAt: { gte: since } }, _count: { _all: true } });
  return groups.map((g) => ({ type: g.type, telegramStatus: g.telegramStatus, count: g._count._all }));
}
