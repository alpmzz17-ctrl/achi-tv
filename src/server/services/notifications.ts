import { prisma } from "../db";
import { env } from "../env";
import { Errors } from "../http";
import type { NotificationType, Prisma } from "@/generated/prisma/client";
import { fmt, getDictionary, normalizeLocale } from "@/lib/i18n";
import { formatDateTime, formatTime } from "@/lib/format";
import type { NotificationDTO, PreferencesDTO, TargetType } from "@/lib/types";
import { assertTargetExists, targetField } from "./favorites";

export const DEFAULT_PREFERENCES: PreferencesDTO = {
  notifyNewEvents: true,
  notifyStartingSoon: true,
  notifyLive: true,
  notifyStatusChange: true,
  notifyAnnouncements: true,
  telegramEnabled: true,
  startingSoonMinutes: 15,
};

export async function getPreferences(userId: string): Promise<PreferencesDTO> {
  const p = await prisma.userPreference.findUnique({ where: { userId } });
  if (!p) return { ...DEFAULT_PREFERENCES };
  const { notifyNewEvents, notifyStartingSoon, notifyLive, notifyStatusChange, notifyAnnouncements, telegramEnabled, startingSoonMinutes } = p;
  return { notifyNewEvents, notifyStartingSoon, notifyLive, notifyStatusChange, notifyAnnouncements, telegramEnabled, startingSoonMinutes };
}

export async function updatePreferences(userId: string, patch: Partial<PreferencesDTO>) {
  await prisma.userPreference.upsert({ where: { userId }, create: { userId, ...patch }, update: patch });
  return getPreferences(userId);
}

// ───────────── subscriptions ─────────────

export async function subscribe(userId: string, targetType: TargetType, targetId: string) {
  await assertTargetExists(targetType, targetId);
  const field = targetField(targetType);
  const existing = await prisma.notificationSubscription.findFirst({ where: { userId, [field]: targetId } });
  if (existing) return existing;
  return prisma.notificationSubscription.create({ data: { userId, targetType, [field]: targetId } });
}

export async function unsubscribe(userId: string, targetType: TargetType, targetId: string) {
  await prisma.notificationSubscription.deleteMany({ where: { userId, [targetField(targetType)]: targetId } });
}

export async function listSubscriptions(userId: string) {
  return prisma.notificationSubscription.findMany({ where: { userId }, orderBy: { createdAt: "desc" } });
}

// ───────────── inbox ─────────────

export async function listInbox(userId: string, page = 1, pageSize = 20) {
  const [rows, total, unread] = await prisma.$transaction([
    prisma.notification.findMany({ where: { userId }, orderBy: { createdAt: "desc" }, skip: (page - 1) * pageSize, take: pageSize }),
    prisma.notification.count({ where: { userId } }),
    prisma.notification.count({ where: { userId, readAt: null } }),
  ]);
  const items: NotificationDTO[] = rows.map((n) => ({
    id: n.id,
    type: n.type,
    title: n.title,
    body: n.body,
    url: n.url,
    readAt: n.readAt?.toISOString() ?? null,
    createdAt: n.createdAt.toISOString(),
  }));
  return { items, total, unread };
}

export async function markRead(userId: string, ids: string[] | "all") {
  const where: Prisma.NotificationWhereInput = { userId, readAt: null, ...(ids === "all" ? {} : { id: { in: ids } }) };
  const res = await prisma.notification.updateMany({ where, data: { readAt: new Date() } });
  return res.count;
}

// ───────────── fan-out ─────────────

type Recipient = {
  id: string;
  locale: string;
  timezone: string;
  telegramId: bigint | null;
  preference: { telegramEnabled: boolean } | null;
};

const PREF_FIELD: Record<NotificationType, keyof PreferencesDTO> = {
  EVENT_PUBLISHED: "notifyNewEvents",
  EVENT_STARTING_SOON: "notifyStartingSoon",
  EVENT_LIVE: "notifyLive",
  EVENT_STATUS_CHANGED: "notifyStatusChange",
  ANNOUNCEMENT: "notifyAnnouncements",
};

/** Users whose preference for `type` is enabled (missing preference row = defaults = enabled). */
function preferenceFilter(type: NotificationType): Prisma.UserWhereInput {
  const field = PREF_FIELD[type];
  return { OR: [{ preference: null }, { preference: { [field]: true } }] };
}

async function interestedUserIds(event: { id: string; sportId: string | null; competitionId: string | null; teamIds: string[]; athleteIds: string[] }, scope: "event" | "broad" | "followers") {
  const eventLevel: Prisma.NotificationSubscriptionWhereInput[] = scope === "followers" ? [] : [{ eventId: event.id }];
  const followLevel: Prisma.NotificationSubscriptionWhereInput[] =
    scope === "event"
      ? []
      : [
          ...(event.sportId ? [{ sportId: event.sportId }] : []),
          ...(event.competitionId ? [{ competitionId: event.competitionId }] : []),
          ...(event.teamIds.length ? [{ teamId: { in: event.teamIds } }] : []),
          ...(event.athleteIds.length ? [{ athleteId: { in: event.athleteIds } }] : []),
        ];
  const or = [...eventLevel, ...followLevel];
  if (!or.length) return [];
  const [subs, favs] = await Promise.all([
    prisma.notificationSubscription.findMany({ where: { OR: or }, select: { userId: true }, distinct: ["userId"] }),
    prisma.favorite.findMany({ where: { OR: or as Prisma.FavoriteWhereInput[] }, select: { userId: true }, distinct: ["userId"] }),
  ]);
  return [...new Set([...subs.map((s) => s.userId), ...favs.map((f) => f.userId)])];
}

async function loadRecipients(userIds: string[], type: NotificationType): Promise<Recipient[]> {
  const out: Recipient[] = [];
  for (let i = 0; i < userIds.length; i += 1000) {
    const chunk = userIds.slice(i, i + 1000);
    const rows = await prisma.user.findMany({
      where: { id: { in: chunk }, status: "ACTIVE", ...preferenceFilter(type) },
      select: { id: true, locale: true, timezone: true, telegramId: true, preference: { select: { telegramEnabled: true } } },
    });
    out.push(...rows);
  }
  return out;
}

function telegramStatusFor(r: Recipient) {
  const botReady = Boolean(env().TELEGRAM_BOT_TOKEN);
  const wants = r.preference ? r.preference.telegramEnabled : true;
  return botReady && r.telegramId && wants ? ("PENDING" as const) : ("SKIPPED" as const);
}

async function insertNotifications(rows: Prisma.NotificationCreateManyInput[]) {
  let created = 0;
  for (let i = 0; i < rows.length; i += 500) {
    const res = await prisma.notification.createMany({ data: rows.slice(i, i + 500), skipDuplicates: true });
    created += res.count;
  }
  return created;
}

export type EventNotice = "PUBLISHED" | "STARTING_SOON" | "LIVE" | "STATUS_CHANGED";

/**
 * Creates per-user notifications for an event milestone. Idempotent: the (userId, dedupeKey)
 * unique constraint means re-running a job never duplicates a notification.
 */
export async function notifyEvent(eventId: string, notice: EventNotice): Promise<number> {
  const event = await prisma.event.findUnique({
    where: { id: eventId },
    include: { participants: { select: { teamId: true, athleteId: true } }, _count: { select: { streams: true } } },
  });
  if (!event || !event.isPublished || event.deletedAt) return 0;

  const type: NotificationType =
    notice === "PUBLISHED" ? "EVENT_PUBLISHED" : notice === "STARTING_SOON" ? "EVENT_STARTING_SOON" : notice === "LIVE" ? "EVENT_LIVE" : "EVENT_STATUS_CHANGED";
  const scope = notice === "PUBLISHED" ? "followers" : notice === "LIVE" ? "broad" : "event";
  // Events imported from a sports-data feed without a broadcast are numerous: people who follow a
  // whole sport are only notified about events that can actually be watched on ACHİ TV.
  const sportWide = !event.externalProvider || event._count.streams > 0;
  const userIds = await interestedUserIds(
    {
      id: event.id,
      sportId: sportWide ? event.sportId : null,
      competitionId: event.competitionId,
      teamIds: event.participants.map((p) => p.teamId).filter((x): x is string => Boolean(x)),
      athleteIds: event.participants.map((p) => p.athleteId).filter((x): x is string => Boolean(x)),
    },
    scope,
  );
  if (!userIds.length) return 0;
  const recipients = await loadRecipients(userIds, type);

  const dedupeKey =
    notice === "PUBLISHED"
      ? `published:${event.id}`
      : notice === "STARTING_SOON"
        ? `soon:${event.id}:${event.startsAt.toISOString()}`
        : notice === "LIVE"
          ? `live:${event.id}`
          : `status:${event.id}:${event.status}:${event.startsAt.toISOString()}`;

  const url = `/events/${event.slug}`;
  const rows: Prisma.NotificationCreateManyInput[] = recipients.map((r) => {
    const locale = normalizeLocale(r.locale);
    const t = getDictionary(locale);
    const time = notice === "STARTING_SOON" ? formatTime(event.startsAt, locale, r.timezone) : formatDateTime(event.startsAt, locale, r.timezone);
    const vars = { title: event.title, time, status: t.status[event.status] };
    const [title, body] =
      notice === "PUBLISHED"
        ? [fmt(t.notifications.published, vars), fmt(t.notifications.publishedBody, vars)]
        : notice === "STARTING_SOON"
          ? [fmt(t.notifications.startingSoon, vars), fmt(t.notifications.startingSoonBody, vars)]
          : notice === "LIVE"
            ? [fmt(t.notifications.live, vars), fmt(t.notifications.liveBody, vars)]
            : [fmt(t.notifications.statusChanged, vars), fmt(t.notifications.statusChangedBody, vars)];
    return { userId: r.id, type, title, body, url, eventId: event.id, dedupeKey, telegramStatus: telegramStatusFor(r) };
  });
  return insertNotifications(rows);
}

/** Users due a "starting soon" reminder respect their own lead time (startingSoonMinutes). */
export async function dueStartingSoon(now = new Date()) {
  const maxLead = 120;
  return prisma.event.findMany({
    where: {
      isPublished: true,
      deletedAt: null,
      status: "SCHEDULED",
      startsAt: { gt: now, lte: new Date(now.getTime() + maxLead * 60_000) },
    },
    select: { id: true, startsAt: true },
  });
}

/** Per-user lead-time aware variant of STARTING_SOON. */
export async function notifyStartingSoonFor(eventId: string, now = new Date()): Promise<number> {
  const event = await prisma.event.findUnique({ where: { id: eventId }, select: { startsAt: true } });
  if (!event) return 0;
  const minutesLeft = (event.startsAt.getTime() - now.getTime()) / 60_000;
  // Fan-out only to users whose lead time has been reached; others get it on a later tick.
  const userIds = await interestedUserIds(
    { id: eventId, sportId: "", competitionId: null, teamIds: [], athleteIds: [] },
    "event",
  );
  if (!userIds.length) return 0;
  const prefs = await prisma.userPreference.findMany({ where: { userId: { in: userIds } }, select: { userId: true, startingSoonMinutes: true } });
  const lead = new Map(prefs.map((p) => [p.userId, p.startingSoonMinutes]));
  const due = userIds.filter((id) => minutesLeft <= (lead.get(id) ?? DEFAULT_PREFERENCES.startingSoonMinutes));
  if (!due.length) return 0;
  return notifyStartingSoonUsers(eventId, due);
}

async function notifyStartingSoonUsers(eventId: string, userIds: string[]) {
  const event = await prisma.event.findUnique({ where: { id: eventId } });
  if (!event || !event.isPublished || event.deletedAt) return 0;
  const recipients = await loadRecipients(userIds, "EVENT_STARTING_SOON");
  const rows: Prisma.NotificationCreateManyInput[] = recipients.map((r) => {
    const locale = normalizeLocale(r.locale);
    const t = getDictionary(locale);
    const vars = { title: event.title, time: formatTime(event.startsAt, locale, r.timezone), status: t.status[event.status] };
    return {
      userId: r.id,
      type: "EVENT_STARTING_SOON",
      title: fmt(t.notifications.startingSoon, vars),
      body: fmt(t.notifications.startingSoonBody, vars),
      url: `/events/${event.slug}`,
      eventId: event.id,
      dedupeKey: `soon:${event.id}:${event.startsAt.toISOString()}`,
      telegramStatus: telegramStatusFor(r),
    };
  });
  return insertNotifications(rows);
}

/** Fans out an announcement to every eligible user exactly once. */
export async function fanOutAnnouncement(announcementId: string): Promise<{ recipients: number }> {
  const a = await prisma.announcement.findUnique({ where: { id: announcementId } });
  if (!a) throw Errors.notFound("Announcement not found");

  const where: Prisma.UserWhereInput = {
    status: "ACTIVE",
    ...preferenceFilter("ANNOUNCEMENT"),
    ...(a.locale ? { locale: a.locale } : {}),
    ...(a.audienceSportId
      ? {
          AND: [
            {
              OR: [
                { favorites: { some: { sportId: a.audienceSportId } } },
                { subscriptions: { some: { sportId: a.audienceSportId } } },
              ],
            },
          ],
        }
      : {}),
  };

  let cursor: string | undefined;
  let total = 0;
  const url = a.linkUrl ?? (a.eventId ? `/events/${(await prisma.event.findUnique({ where: { id: a.eventId }, select: { slug: true } }))?.slug ?? ""}` : null);
  for (;;) {
    const batch = await prisma.user.findMany({
      where,
      select: { id: true, locale: true, timezone: true, telegramId: true, preference: { select: { telegramEnabled: true } } },
      orderBy: { id: "asc" },
      take: 1000,
      ...(cursor ? { skip: 1, cursor: { id: cursor } } : {}),
    });
    if (!batch.length) break;
    cursor = batch[batch.length - 1]!.id;
    total += await insertNotifications(
      batch.map((r) => ({
        userId: r.id,
        type: "ANNOUNCEMENT" as const,
        title: a.title,
        body: a.body,
        url,
        eventId: a.eventId,
        announcementId: a.id,
        dedupeKey: `announcement:${a.id}`,
        telegramStatus: telegramStatusFor(r),
      })),
    );
  }
  return { recipients: total };
}

/** Recomputes delivery counters of an announcement from its notifications. */
export async function refreshAnnouncementStats(announcementId: string) {
  const groups = await prisma.notification.groupBy({ by: ["telegramStatus"], where: { announcementId }, _count: { _all: true } });
  const count = (s: string) => groups.find((g) => g.telegramStatus === s)?._count._all ?? 0;
  const recipientCount = groups.reduce((n, g) => n + g._count._all, 0);
  const pending = count("PENDING");
  await prisma.announcement.update({
    where: { id: announcementId },
    data: {
      recipientCount,
      sentCount: count("SENT") + count("SKIPPED"),
      failedCount: count("FAILED"),
      ...(pending === 0 ? { status: "SENT", sentAt: new Date() } : {}),
    },
  });
}
