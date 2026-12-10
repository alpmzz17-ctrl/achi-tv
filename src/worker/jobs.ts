import { prisma } from "@/server/db";
import { env, miniAppUrl } from "@/server/env";
import { logger } from "@/server/logger";
import { escapeHtml, sendTelegramMessage, type InlineButton, type SendResult } from "@/server/telegram/api";
import { setEventStatus } from "@/server/services/admin/events";
import { dispatchAnnouncement } from "@/server/services/admin/announcements";
import { dueStartingSoon, notifyStartingSoonFor, refreshAnnouncementStats } from "@/server/services/notifications";
import { checkAllSources } from "@/server/streams/health";
import { ONGOING_STATUSES } from "@/lib/status";

const STALE_START_MS = 6 * 60 * 60 * 1000;
const DEFAULT_MAX_LIVE_MS = 6 * 60 * 60 * 1000;

/**
 * Automatic status updates for events with autoStatus=true:
 *  SCHEDULED → LIVE when startsAt is reached (only if it started within the last 6h)
 *  LIVE → FINISHED when endsAt passes (or 6h after start when no end time is set)
 */
export async function runAutoStatus(now = new Date()) {
  const toLive = await prisma.event.findMany({
    where: { autoStatus: true, deletedAt: null, status: "SCHEDULED", startsAt: { lte: now, gt: new Date(now.getTime() - STALE_START_MS) } },
    select: { id: true },
  });
  for (const e of toLive) await setEventStatus(e.id, "LIVE", null);

  const toFinish = await prisma.event.findMany({
    where: {
      autoStatus: true,
      deletedAt: null,
      status: { in: [...ONGOING_STATUSES] },
      OR: [{ endsAt: { lte: now } }, { endsAt: null, startsAt: { lte: new Date(now.getTime() - DEFAULT_MAX_LIVE_MS) } }],
    },
    select: { id: true },
  });
  for (const e of toFinish) await setEventStatus(e.id, "FINISHED", null);
  return { live: toLive.length, finished: toFinish.length };
}

export async function runStartingSoon(now = new Date()) {
  const events = await dueStartingSoon(now);
  let created = 0;
  for (const e of events) created += await notifyStartingSoonFor(e.id, now);
  return { events: events.length, notifications: created };
}

export async function runScheduledAnnouncements(now = new Date()) {
  const due = await prisma.announcement.findMany({ where: { status: "SCHEDULED", scheduledAt: { lte: now } }, select: { id: true } });
  for (const a of due) {
    try {
      await dispatchAnnouncement(a.id);
    } catch (err) {
      logger.error({ err, announcementId: a.id }, "announcement dispatch failed");
    }
  }
  const sending = await prisma.announcement.findMany({ where: { status: "SENDING" }, select: { id: true } });
  for (const a of sending) await refreshAnnouncementStats(a.id);
  return { dispatched: due.length };
}

type Sender = (chatId: bigint, text: string, buttons: InlineButton[][]) => Promise<SendResult>;

/** Delivers queued Telegram notifications (~20 msg/s, honours 429 retry_after, max 3 attempts). */
export async function runTelegramDelivery(limit = 200, send: Sender = sendTelegramMessage) {
  if (!env().TELEGRAM_BOT_TOKEN && send === sendTelegramMessage) return { sent: 0, failed: 0 };
  const queue = await prisma.notification.findMany({
    where: { telegramStatus: "PENDING" },
    orderBy: { createdAt: "asc" },
    take: limit,
    include: { user: { select: { telegramId: true, status: true } } },
  });
  let sent = 0;
  let failed = 0;
  const announcements = new Set<string>();
  for (const n of queue) {
    if (!n.user.telegramId || n.user.status !== "ACTIVE") {
      await prisma.notification.update({ where: { id: n.id }, data: { telegramStatus: "SKIPPED" } });
      continue;
    }
    const base = miniAppUrl().replace(/\/$/, "");
    const link = n.url ? (n.url.startsWith("http") ? n.url : `${base}${n.url.replace(/^\/tg/, "")}`) : null;
    const buttons: InlineButton[][] = link ? [[{ text: "ACHİ TV", ...(link.startsWith(base) ? { web_app: { url: link } } : { url: link }) }]] : [];
    const text = `<b>${escapeHtml(n.title)}</b>\n${escapeHtml(n.body)}`;
    const r = await send(n.user.telegramId, text, buttons);
    if (r.ok) {
      sent++;
      await prisma.notification.update({ where: { id: n.id }, data: { telegramStatus: "SENT", sentAt: new Date(), attempts: { increment: 1 }, telegramError: null } });
    } else {
      const attempts = n.attempts + 1;
      const giveUp = r.permanent || attempts >= 3;
      if (giveUp) failed++;
      await prisma.notification.update({
        where: { id: n.id },
        data: { telegramStatus: giveUp ? "FAILED" : "PENDING", attempts, telegramError: r.error.slice(0, 300) },
      });
      // user blocked the bot → stop trying to deliver to them
      if (r.permanent && /blocked|deactivated|chat not found/i.test(r.error)) {
        await prisma.userPreference.upsert({ where: { userId: n.userId }, create: { userId: n.userId, telegramEnabled: false }, update: { telegramEnabled: false } });
      }
      if (r.retryAfter) {
        logger.warn({ retryAfter: r.retryAfter }, "telegram rate limited; pausing delivery");
        break;
      }
    }
    if (n.announcementId) announcements.add(n.announcementId);
    await new Promise((res) => setTimeout(res, 50));
  }
  for (const id of announcements) await refreshAnnouncementStats(id);
  return { sent, failed };
}

/** Retention policy: sessions, link tokens, old read notifications, view history and error logs. */
export async function runCleanup(now = new Date()) {
  const days = (n: number) => new Date(now.getTime() - n * 24 * 60 * 60 * 1000);
  const [sessions, tokens, notifications, views, errors, syncRuns] = await prisma.$transaction([
    prisma.session.deleteMany({ where: { expiresAt: { lt: now } } }),
    prisma.telegramLinkToken.deleteMany({ where: { OR: [{ expiresAt: { lt: days(1) } }, { usedAt: { lt: days(1) } }] } }),
    prisma.notification.deleteMany({ where: { createdAt: { lt: days(180) }, telegramStatus: { not: "PENDING" } } }),
    prisma.viewHistory.deleteMany({ where: { startedAt: { lt: days(400) } } }),
    prisma.playbackError.deleteMany({ where: { createdAt: { lt: days(90) } } }),
    prisma.dataSyncRun.deleteMany({ where: { startedAt: { lt: days(30) } } }),
  ]);
  return { sessions: sessions.count, tokens: tokens.count, notifications: notifications.count, views: views.count, errors: errors.count, syncRuns: syncRuns.count };
}

export { runDataSync } from "@/server/providers/data/sync";

export async function runHealthChecks() {
  return { checked: await checkAllSources() };
}
