import Link from "next/link";
import { notFound } from "next/navigation";
import { AdminHeader, Panel, Pill, Table, Td, When } from "@/components/admin/kit";
import { LicenseFormButton, SourceFormButton } from "@/components/admin/stream-forms";
import { DeleteLicenseButton, DeleteSourceButton, HealthCheckButton, SourceToggle } from "@/components/admin/stream-actions";
import { HealthBadge } from "@/components/ui/badge";
import { StreamPreview } from "@/components/admin/stream-preview";
import { requirePagePermission } from "@/server/auth/current-user";
import { hasPermission } from "@/server/auth/rbac";
import { getSource } from "@/server/services/admin/streams";
import { getAdminI18n } from "@/server/admin-i18n";

export async function generateMetadata() {
  return { title: (await getAdminI18n()).at("Stream source") };
}

export default async function StreamSourcePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requirePagePermission("streams:read");
  const canWrite = hasPermission(user.permissions, "streams:write");
  const { at, t } = await getAdminI18n();
  const HEALTH = t.player.health;
  const s = await getSource(id).catch(() => null);
  if (!s) notFound();
  const opts = (s.signingOptions ?? null) as { tokenParam?: string; expiresParam?: string; ttlSeconds?: number } | null;

  return (
    <>
      <AdminHeader
        title={s.name}
        description={`${s.providerName} · ${s.kind.replace("HLS_", "").toLowerCase()} · ${s.maskedUrl}`}
        actions={
          canWrite ? (
            <>
              <HealthCheckButton id={s.id} />
              <SourceFormButton initial={{ id: s.id, name: s.name, providerName: s.providerName, kind: s.kind, hasSigningSecret: s.hasSigningSecret, maskedUrl: s.maskedUrl, isEnabled: s.isEnabled, signingOptions: opts }}>{at("Edit")}</SourceFormButton>
              <DeleteSourceButton id={s.id} name={s.name} />
            </>
          ) : null
        }
      />

      {canWrite ? (
        <div className="mb-6 max-w-3xl">
          <Panel title={at("Playback test")}>
            <StreamPreview id={s.id} />
          </Panel>
        </div>
      ) : null}

      <div className="grid gap-6 xl:grid-cols-3">
        <Panel title={at("Status")}>
          <dl className="space-y-3 text-sm">
            <div className="flex items-center justify-between">
              <dt className="text-muted">{at("Health")}</dt>
              <dd>
                <HealthBadge health={s.health} label={HEALTH[s.health]} />
              </dd>
            </div>
            <div className="flex items-center justify-between">
              <dt className="text-muted">{at("Enabled")}</dt>
              <dd>
                <SourceToggle id={s.id} enabled={s.isEnabled} disabled={!canWrite} />
              </dd>
            </div>
            <div className="flex items-center justify-between">
              <dt className="text-muted">{at("Last check")}</dt>
              <dd><When iso={s.lastCheckedAt} /></dd>
            </div>
            <div className="flex items-center justify-between">
              <dt className="text-muted">{at("Latency")}</dt>
              <dd className="tabular-nums">{s.lastLatencyMs != null ? `${s.lastLatencyMs} ms` : "—"}</dd>
            </div>
            <div className="flex items-center justify-between">
              <dt className="text-muted">{at("Consecutive failures")}</dt>
              <dd className="tabular-nums">{s.consecutiveFailures}</dd>
            </div>
            {s.lastError ? <p className="rounded-md bg-danger/10 p-2 font-mono text-xs text-danger">{s.lastError}</p> : null}
            {s.kind === "HLS_SIGNED" ? (
              <div className="flex items-center justify-between">
                <dt className="text-muted">{at("Signing secret")}</dt>
                <dd>{s.hasSigningSecret ? <Pill tone="success">{at("stored")}</Pill> : <Pill tone="danger">{at("missing")}</Pill>}</dd>
              </div>
            ) : null}
          </dl>
        </Panel>

        <Panel title={at("Licenses")} className="xl:col-span-2" actions={canWrite ? <LicenseFormButton sourceId={s.id} /> : null}>
          {s.licenses.length ? (
            <ul className="divide-y divide-line text-sm">
              {s.licenses.map((l) => (
                <li key={l.id} className="flex flex-wrap items-center gap-3 py-3">
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold text-white">
                      {l.licensor} <span className="font-normal text-muted">· {l.reference}</span>
                    </p>
                    <p className="text-xs text-muted">
                      <When iso={l.validFrom} dateOnly /> → {l.validUntil ? <When iso={l.validUntil} dateOnly /> : at("open-ended")} · {l.territories.join(", ")}
                    </p>
                    {l.documentUrl ? (
                      <a href={l.documentUrl} target="_blank" rel="noreferrer noopener" className="text-xs text-accent-300 hover:underline">
                        {at("Contract document")}
                      </a>
                    ) : null}
                  </div>
                  <Pill tone={l.active ? "success" : "neutral"}>{l.active ? at("active") : at("inactive")}</Pill>
                  {canWrite ? <DeleteLicenseButton sourceId={s.id} licenseId={l.id} /> : null}
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-danger">{at("No license on file. This source is not playable until a valid license is recorded.")}</p>
          )}
        </Panel>
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-2">
        <Panel title={at("Assigned events")}>
          {s.events.length ? (
            <ul className="divide-y divide-line text-sm">
              {s.events.map((e) => (
                <li key={e.id} className="flex items-center justify-between gap-3 py-2">
                  <Link href={`/admin/events/${e.id}`} className="min-w-0 truncate hover:text-white">
                    {e.title}
                  </Link>
                  <span className="shrink-0 text-xs text-muted">
                    {e.priority === 0 ? t.player.primary : at("Backup {n}", { n: e.priority })} · <When iso={e.startsAt} />
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted">{at("Not assigned to any event.")}</p>
          )}
        </Panel>
        <Panel title={at("Playback errors")}>
          {s.errors.length ? (
            <ul className="divide-y divide-line text-sm">
              {s.errors.map((e) => (
                <li key={e.id} className="py-2">
                  <p>
                    <span className="font-mono text-xs text-danger">{e.code}</span> <span className="text-fg/80">{e.message}</span>
                  </p>
                  <p className="text-xs text-subtle">
                    {e.event?.title ?? "—"} · <When iso={e.createdAt} />
                  </p>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted">{at("No playback errors reported.")}</p>
          )}
        </Panel>
      </div>

      <h2 className="mb-3 mt-8 font-display text-base font-bold text-white">{at("Health check history")}</h2>
      <Table head={[at("Checked"), at("Result"), "HTTP", at("Latency"), at("Error")]} empty={at("No checks yet. The worker checks enabled sources every few minutes.")}>
        {s.checks.map((c) => (
          <tr key={c.id}>
            <Td className="whitespace-nowrap text-xs"><When iso={c.checkedAt} /></Td>
            <Td>
              <HealthBadge health={c.status} label={HEALTH[c.status]} />
            </Td>
            <Td className="tabular-nums">{c.httpStatus ?? "—"}</Td>
            <Td className="tabular-nums">{c.latencyMs != null ? `${c.latencyMs} ms` : "—"}</Td>
            <Td className="max-w-md truncate font-mono text-xs text-muted">{c.error ?? ""}</Td>
          </tr>
        ))}
      </Table>
    </>
  );
}
