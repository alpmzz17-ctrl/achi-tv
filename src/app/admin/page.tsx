import Link from "next/link";
import { AdminHeader, Panel, Pill, StatCard, When } from "@/components/admin/kit";
import { ViewsChart } from "@/components/admin/views-chart";
import { HealthBadge } from "@/components/ui/badge";
import { dashboardStats } from "@/server/services/admin/analytics";
import { getCurrentUser } from "@/server/auth/current-user";
import { hasPermission } from "@/server/auth/rbac";
import { isInPlay } from "@/lib/status";

export const metadata = { title: "Dashboard" };

const HEALTH_LABEL = { UNKNOWN: "Not checked", ONLINE: "Online", DEGRADED: "Degraded", OFFLINE: "Offline" } as const;

export default async function AdminDashboard() {
  const user = await getCurrentUser();
  if (!user || !hasPermission(user.permissions, "analytics:read")) {
    return (
      <>
        <AdminHeader title="Dashboard" />
        <Panel>
          <p className="text-sm text-muted">Use the navigation to manage the areas your role can access.</p>
        </Panel>
      </>
    );
  }
  const s = await dashboardStats();
  const fmt = (n: number) => n.toLocaleString("en");
  return (
    <>
      <AdminHeader title="Dashboard" description="All figures are computed from the live database." />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Live events" value={fmt(s.events.live)} tone={s.events.live ? "live" : undefined} hint={`${fmt(s.events.upcoming)} upcoming published`} />
        <StatCard label="Users" value={fmt(s.users.total)} hint={`${fmt(s.users.new7d)} new in 7 days · ${fmt(s.users.telegram)} via Telegram`} />
        <StatCard label="Active users" value={fmt(s.users.active24h)} hint={`24 h · ${fmt(s.users.active7d)} in 7 days`} />
        <StatCard label="Views" value={fmt(s.views.last24h)} hint={`24 h · ${fmt(s.views.total)} all time`} />
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <Panel title="Daily views (30 days)">
          <ViewsChart data={s.views.daily} />
        </Panel>
        <Panel title="Attention">
          <ul className="space-y-3 text-sm">
            <li className="flex items-center justify-between">
              <span className="text-fg/80">Playback errors (24 h)</span>
              <Pill tone={s.playbackErrors24h ? "warning" : "success"}>{s.playbackErrors24h}</Pill>
            </li>
            <li className="flex items-center justify-between">
              <span className="text-fg/80">Open takedown requests</span>
              <Link href="/admin/takedowns">
                <Pill tone={s.pendingTakedowns ? "danger" : "success"}>{s.pendingTakedowns}</Pill>
              </Link>
            </li>
            <li className="flex items-center justify-between">
              <span className="text-fg/80">Sources offline</span>
              <Pill tone={s.sources.some((x) => x.isEnabled && x.health === "OFFLINE") ? "danger" : "success"}>{s.sources.filter((x) => x.isEnabled && x.health === "OFFLINE").length}</Pill>
            </li>
          </ul>
        </Panel>
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-3">
        <Panel title="Most watched">
          {s.popular.length ? (
            <ol className="space-y-2.5 text-sm">
              {s.popular.map((p, i) => (
                <li key={p.id} className="flex items-center gap-3">
                  <span className="w-4 text-right text-xs text-subtle">{i + 1}</span>
                  <Link href={`/admin/events/${p.id}`} className="min-w-0 flex-1 truncate hover:text-white">
                    {p.title}
                  </Link>
                  {isInPlay(p.status) ? <Pill tone="live">LIVE</Pill> : null}
                  <span className="tabular-nums text-muted">{fmt(p.viewCount)}</span>
                </li>
              ))}
            </ol>
          ) : (
            <p className="text-sm text-muted">No views yet.</p>
          )}
        </Panel>
        <Panel title="Stream health" actions={<Link href="/admin/streams" className="text-xs font-semibold text-accent-300">Manage</Link>}>
          {s.sources.length ? (
            <ul className="space-y-2.5 text-sm">
              {s.sources.map((src) => (
                <li key={src.id} className="flex items-center justify-between gap-3">
                  <Link href={`/admin/streams/${src.id}`} className="min-w-0 truncate hover:text-white">
                    {src.name}
                    {!src.isEnabled ? <span className="ml-2 text-xs text-subtle">disabled</span> : null}
                  </Link>
                  <HealthBadge health={src.health} label={HEALTH_LABEL[src.health]} />
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted">No stream sources configured.</p>
          )}
        </Panel>
        <Panel title="Recent activity" actions={<Link href="/admin/activity" className="text-xs font-semibold text-accent-300">All</Link>}>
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
            <p className="text-sm text-muted">No admin activity yet.</p>
          )}
        </Panel>
      </div>
    </>
  );
}
