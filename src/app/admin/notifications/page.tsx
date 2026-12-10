import { AlertTriangle } from "lucide-react";
import { AdminHeader, Panel } from "@/components/admin/kit";
import { AnnouncementComposer, AnnouncementList } from "@/components/admin/announcements";
import { requirePagePermission } from "@/server/auth/current-user";
import { deliveryOverview, listAnnouncements } from "@/server/services/admin/announcements";
import { listAdminCategories } from "@/server/services/admin/catalog";
import { isTelegramConfigured } from "@/server/env";
import { prisma } from "@/server/db";
import { pickLocalized } from "@/lib/i18n/config";
import { OPEN_STATUSES } from "@/lib/status";

export const metadata = { title: "Notifications" };

const TYPE_LABEL: Record<string, string> = {
  EVENT_PUBLISHED: "New event (followed team/sport)",
  EVENT_STARTING_SOON: "Starting soon reminder",
  EVENT_LIVE: "Event is live",
  EVENT_STATUS_CHANGED: "Postponed / cancelled",
  ANNOUNCEMENT: "Announcement",
};
const STATUSES = ["SENT", "PENDING", "FAILED", "SKIPPED"] as const;

export default async function NotificationsPage() {
  await requirePagePermission("notifications:send");
  const [items, overview, categories, events] = await Promise.all([
    listAnnouncements(),
    deliveryOverview(),
    listAdminCategories(),
    prisma.event.findMany({
      where: { deletedAt: null, isPublished: true, status: { in: [...OPEN_STATUSES] } },
      select: { id: true, title: true },
      orderBy: { startsAt: "asc" },
      take: 100,
    }),
  ]);
  const sports = categories.map((c) => ({ id: c.id, name: pickLocalized(c.names, "en") }));
  const sportNames = Object.fromEntries(categories.map((c) => [c.slug, pickLocalized(c.names, "en")]));

  const types = [...new Set(overview.map((o) => o.type))];
  const count = (type: string, status: string) => overview.find((o) => o.type === type && o.telegramStatus === status)?.count ?? 0;

  return (
    <>
      <AdminHeader title="Notifications" description="Announcements go to the in-app inbox and, for users who linked Telegram and enabled it, to the bot." />
      {!isTelegramConfigured() ? (
        <div className="mb-6 flex items-start gap-3 rounded-[var(--radius-md)] border border-warning/30 bg-warning/10 p-4 text-sm text-warning">
          <AlertTriangle className="mt-0.5 size-4 shrink-0" />
          <p>
            Telegram is not configured (<code className="font-mono">TELEGRAM_BOT_TOKEN</code> is empty). Notifications are stored in the in-app inbox only; Telegram deliveries are marked as skipped.
          </p>
        </div>
      ) : null}
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
        <AnnouncementComposer sports={sports} events={events} />
        <Panel title="Telegram delivery, last 7 days">
          {types.length ? (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="text-xs uppercase tracking-wider text-muted">
                  <tr>
                    <th className="py-2 pr-3 font-semibold">Type</th>
                    {STATUSES.map((s) => (
                      <th key={s} className="px-2 py-2 text-right font-semibold">
                        {s.toLowerCase()}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {types.map((t) => (
                    <tr key={t}>
                      <td className="py-2 pr-3">{TYPE_LABEL[t] ?? t}</td>
                      {STATUSES.map((s) => (
                        <td key={s} className={`px-2 py-2 text-right tabular-nums ${s === "FAILED" && count(t, s) ? "text-danger" : ""}`}>
                          {count(t, s)}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="mt-3 text-xs text-subtle">“Skipped” means the user has no linked Telegram account, turned Telegram delivery off, or the bot is not configured.</p>
            </div>
          ) : (
            <p className="text-sm text-muted">No notifications in the last 7 days.</p>
          )}
        </Panel>
      </div>
      <h2 className="mb-3 mt-8 font-display text-base font-bold text-white">Announcements</h2>
      <AnnouncementList items={items as Parameters<typeof AnnouncementList>[0]["items"]} sportNames={sportNames} />
    </>
  );
}
