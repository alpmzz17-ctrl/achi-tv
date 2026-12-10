import Link from "next/link";
import { AdminHeader, Panel, Pill, StatCard, When } from "@/components/admin/kit";
import { ViewsChart } from "@/components/admin/views-chart";
import { HealthBadge } from "@/components/ui/badge";
import { dashboardStats } from "@/server/services/admin/analytics";
import { getCurrentUser } from "@/server/auth/current-user";
import { hasPermission } from "@/server/auth/rbac";
import { getAdminI18n } from "@/server/admin-i18n";
import { LOCALE_LABELS } from "@/lib/i18n/config";
import { isInPlay } from "@/lib/status";

export async function generateMetadata() {
  const { t } = await getAdminI18n();
  return { title: t.admin.dashboard };
}

export default async function AdminDashboard() {
  const { at, t, locale } = await getAdminI18n();
  const user = await getCurrentUser();
  if (!user || !hasPermission(user.permissions, "analytics:read")) {
    return (
      <>
        <AdminHeader title={t.admin.dashboard} />
        <Panel>
          <p className="text-sm text-muted">{at("Use the navigation to manage the areas your role can access.")}</p>
        </Panel>
      </>
    );
  }
  const s = await dashboardStats();
  const fmt = (n: number) => n.toLocaleString(LOCALE_LABELS[locale].intl);
  return (
    <>
      <AdminHeader title={t.admin.dashboard} description={at("All figures are computed from the live database.")} />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label={at("Live events")} value={fmt(s.events.live)} tone={s.events.live ? "live" : undefined} hint={at("{n} upcoming published", { n: fmt(s.events.upcoming) })} />
        <StatCard label={at("Users")} value={fmt(s.users.total)} hint={at("{n} new in 7 days · {tg} via Telegram", { n: fmt(s.users.new7d), tg: fmt(s.users.telegram) })} />
        <StatCard label={at("Active users")} value={fmt(s.users.active24h)} hint={at("24 h · {n} in 7 days", { n: fmt(s.users.active7d) })} />
        <StatCard label={at("Views")} value={fmt(s.views.last24h)} hint={at("24 h · {n} all time", { n: fmt(s.views.total) })} />
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <Panel title={at("Daily views (30 days)")}>
          <ViewsChart data={s.views.daily} />
        </Panel>
        <Panel title={at("Attention")}>
          <ul className="space-y-3 text-sm">
            <li className="flex items-center justify-between">
              <span className="text-fg/80">{at("Playback errors (24 h)")}</span>
              <Pill tone={s.playbackErrors24h ? "warning" : "success"}>{s.playbackErrors24h}</Pill>
            </li>
            <li className="flex items-center justify-between">
              <span className="text-fg/80">{at("Open takedown requests")}</span>
              <Link href="/admin/takedowns">
                <Pill tone={s.pendingTakedowns ? "danger" : "success"}>{s.pendingTakedowns}</Pill>
              </Link>
            </li>
            <li className="flex items-center justify-between">
              <span className="text-fg/80">{at("Sources offline")}</span>
              <Pill tone={s.sources.some((x) => x.isEnabled && x.health === "OFFLINE") ? "danger" : "success"}>{s.sources.filter((x) => x.isEnabled && x.health === "OFFLINE").length}</Pill>
            </li>
          </ul>
        </Panel>
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-3">
        <Panel title={at("Most watched")}>
          {s.popular.length ? (
            <ol className="space-y-2.5 text-sm">
              {s.popular.map((p, i) => (
                <li key={p.id} className="flex items-center gap-3">
                  <span className="w-4 text-right text-xs text-subtle">{i + 1}</span>
                  <Link href={`/admin/events/${p.id}`} className="min-w-0 flex-1 truncate hover:text-white">
                    {p.title}
                  </Link>
                  {isInPlay(p.status) ? <Pill tone="live">{t.status[p.status]}</Pill> : null}
                  <span className="tabular-nums text-muted">{fmt(p.viewCount)}</span>
                </li>
              ))}
            </ol>
          ) : (
            <p className="text-sm text-muted">{at("No views yet.")}</p>
          )}
        </Panel>
        <Panel title={at("Stream health")} actions={<Link href="/admin/streams" className="text-xs font-semibold text-accent-300">{at("Manage")}</Link>}>
          {s.sources.length ? (
            <ul className="space-y-2.5 text-sm">
              {s.sources.map((src) => (
                <li key={src.id} className="flex items-center justify-between gap-3">
                  <Link href={`/admin/streams/${src.id}`} className="min-w-0 truncate hover:text-white">
                    {src.name}
                    {!src.isEnabled ? <span className="ml-2 text-xs text-subtle">{at("disabled")}</span> : null}
                  </Link>
                  <HealthBadge health={src.health} label={t.player.health[src.health]} />
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted">{at("No stream sources configured.")}</p>
          )}
        </Panel>
        <Panel title={at("Recent activity")} actions={<Link href="/admin/activity" className="text-xs font-semibold text-accent-300">{t.common.all}</Link>}>
          {s.recentActivity.length ? (
            <ul className="space-y-2.5 text-sm">
              {s.recentActivity.map((a) => (
                <li key={a.id}>
                  <p className="truncate">
                    <span className="font-mono text-xs text-accent-300">{a.action}</span> <span className="text-fg/80">{a.summary}</span>
                  </p>
                  <p className="text-xs text-subtle">
                    {a.actor} · <When iso={typeof a.createdAt === "string" ? a.createdAt : new Date(a.createdAt).toISOString()} />
                  </p>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted">{at("No admin activity yet.")}</p>
          )}
        </Panel>
      </div>
    </>
  );
}
