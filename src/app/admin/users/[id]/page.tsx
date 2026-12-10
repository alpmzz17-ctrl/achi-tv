import Link from "next/link";
import { notFound } from "next/navigation";
import { AdminHeader, Panel, Pill, StatCard, When } from "@/components/admin/kit";
import { UserControls } from "@/components/admin/user-controls";
import { requirePagePermission } from "@/server/auth/current-user";
import { hasPermission } from "@/server/auth/rbac";
import { getUserDetail, listRoles } from "@/server/services/admin/users";
import { formatDateTime } from "@/lib/admin-format";
import { LOCALE_LABELS, isLocale } from "@/lib/i18n/config";
import { getAdminI18n } from "@/server/admin-i18n";

export async function generateMetadata() {
  return { title: (await getAdminI18n()).at("User") };
}

export default async function UserDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const me = await requirePagePermission("users:read");
  const { at, locale } = await getAdminI18n();
  const [u, roles] = await Promise.all([getUserDetail(id).catch(() => null), listRoles()]);
  if (!u) notFound();
  const isSuper = hasPermission(me.permissions, "roles:manage");
  // Only super admins can grant admin roles; others see USER/EDITOR plus the user's current role.
  const grantable = roles.filter((r) => isSuper || ["USER", "EDITOR"].includes(r.name) || r.name === u.role).map((r) => ({ name: r.name, label: at(r.label) }));
  const targetIsSuper = roles.find((r) => r.name === u.role)?.permissions.includes("*") ?? false;
  const canWrite = hasPermission(me.permissions, "users:write") && (!targetIsSuper || isSuper);

  return (
    <>
      <AdminHeader
        title={u.displayName}
        description={at("Joined {joined} · last seen {seen}", { joined: formatDateTime(u.createdAt, me.timezone, true, locale), seen: formatDateTime(u.lastSeenAt, me.timezone, true, locale) })}
        actions={u.status === "ACTIVE" ? <Pill tone="success">{at("active")}</Pill> : <Pill tone="danger">{at("suspended")}</Pill>}
      />
      <div className="grid gap-6 xl:grid-cols-3">
        <Panel title={at("Account")} className="xl:col-span-2">
          <dl className="grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-xs text-muted">{at("Email")}</dt>
              <dd>{u.email ?? "—"}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted">Telegram</dt>
              <dd>{u.telegramId ? `${u.telegramUsername ? `@${u.telegramUsername} · ` : ""}${u.telegramId}` : at("Not linked")}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted">{at("Language")}</dt>
              <dd>{isLocale(u.locale) ? LOCALE_LABELS[u.locale].name : u.locale}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted">{at("Time zone")}</dt>
              <dd>{u.timezone}</dd>
            </div>
            {u.status === "SUSPENDED" ? (
              <div className="sm:col-span-2">
                <dt className="text-xs text-muted">{at("Suspended")}</dt>
                <dd>
                  <When iso={u.suspendedAt} />
                  {u.suspendReason ? ` — ${u.suspendReason}` : ""}
                </dd>
              </div>
            ) : null}
          </dl>
          <div className="mt-6 border-t border-line pt-5">
            <UserControls user={{ id: u.id, role: u.role, status: u.status, displayName: u.displayName }} roles={grantable} isSelf={u.id === me.id} canWrite={canWrite} />
          </div>
        </Panel>
        <div className="grid gap-4">
          <StatCard label={at("Favorites")} value={u.stats.favorites} />
          <StatCard label={at("Notifications received")} value={u.stats.notifications} />
        </div>
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-3">
        <Panel title={at("Recently watched")}>
          {u.views.length ? (
            <ul className="space-y-2 text-sm">
              {u.views.map((v) => (
                <li key={v.id} className="flex justify-between gap-3">
                  <Link href={`/events/${v.event.slug}`} className="truncate hover:text-white">
                    {v.event.title}
                  </Link>
                  <span className="shrink-0 text-xs text-subtle"><When iso={v.startedAt} /></span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted">{at("No viewing history.")}</p>
          )}
        </Panel>
        <Panel title={at("Sessions")}>
          {u.sessions.length ? (
            <ul className="space-y-2.5 text-sm">
              {u.sessions.map((s) => (
                <li key={s.id}>
                  <p className="truncate text-fg/80">{s.userAgent ?? at("Unknown client")}</p>
                  <p className="text-xs text-subtle">
                    {at("last used")} <When iso={s.lastUsedAt} /> · {at("expires")} <When iso={s.expiresAt} dateOnly />
                  </p>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted">{at("No active sessions.")}</p>
          )}
        </Panel>
        <Panel title={at("Audit trail")}>
          {u.activity.length ? (
            <ul className="space-y-2.5 text-sm">
              {u.activity.map((a) => (
                <li key={a.id}>
                  <p>
                    <span className="font-mono text-xs text-accent-300">{a.action}</span> <span className="text-fg/80">{a.summary}</span>
                  </p>
                  <p className="text-xs text-subtle"><When iso={a.createdAt} /></p>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted">{at("No recorded admin actions.")}</p>
          )}
        </Panel>
      </div>
    </>
  );
}
