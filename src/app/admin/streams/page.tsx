import Link from "next/link";
import { AdminHeader, Panel, Pill, Table, Td, When } from "@/components/admin/kit";
import { SourceFormButton } from "@/components/admin/stream-forms";
import { SourceToggle } from "@/components/admin/stream-actions";
import { HealthBadge } from "@/components/ui/badge";
import { requirePagePermission } from "@/server/auth/current-user";
import { hasPermission } from "@/server/auth/rbac";
import { listSources, recentPlaybackErrors } from "@/server/services/admin/streams";

export const metadata = { title: "Streams" };
const HEALTH = { UNKNOWN: "Not checked", ONLINE: "Online", DEGRADED: "Degraded", OFFLINE: "Offline" } as const;

export default async function StreamsPage() {
  const user = await requirePagePermission("streams:read");
  const canWrite = hasPermission(user.permissions, "streams:write");
  const [sources, errors] = await Promise.all([listSources(), recentPlaybackErrors(20)]);
  return (
    <>
      <AdminHeader
        title="Stream sources"
        description="Licensed video sources: HLS, Mux, Cloudflare Stream, official YouTube channels and allow-listed partner players. URLs and secrets are encrypted at rest and never sent to viewers; health is checked by the worker."
        actions={canWrite ? <SourceFormButton>New source</SourceFormButton> : null}
      />
      <Table head={["Source", "Type", "Host", "License", "Health", "Events", "Enabled"]} empty="No stream sources yet.">
        {sources.map((s) => (
          <tr key={s.id} className="hover:bg-white/[0.02]">
            <Td>
              <Link href={`/admin/streams/${s.id}`} className="font-semibold text-white hover:text-accent-300">
                {s.name}
              </Link>
              <p className="text-xs text-muted">{s.providerName}</p>
            </Td>
            <Td>
              <Pill>{s.kind.replace("HLS_", "").replace("_", " ").toLowerCase()}</Pill>
            </Td>
            <Td className="font-mono text-xs text-muted">{s.host}</Td>
            <Td>{s.licensed ? <Pill tone="success">valid</Pill> : <Pill tone="danger">none</Pill>}</Td>
            <Td>
              <HealthBadge health={s.health} label={HEALTH[s.health]} />
              <p className="mt-1 text-[11px] text-subtle">
                {s.lastCheckedAt ? (
                  <>
                    <When iso={s.lastCheckedAt} />
                    {s.lastLatencyMs != null ? ` · ${s.lastLatencyMs} ms` : ""}
                  </>
                ) : (
                  "never checked"
                )}
              </p>
            </Td>
            <Td className="tabular-nums">{s.eventCount}</Td>
            <Td>
              <SourceToggle id={s.id} enabled={s.isEnabled} disabled={!canWrite} />
            </Td>
          </tr>
        ))}
      </Table>

      <Panel title="Recent playback errors" className="mt-6">
        {errors.length ? (
          <ul className="divide-y divide-line text-sm">
            {errors.map((e) => (
              <li key={e.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-2">
                <span className="font-mono text-xs text-danger">{e.code}</span>
                <span className="min-w-0 flex-1 truncate text-fg/80">{e.message ?? "—"}</span>
                <span className="text-xs text-muted">{e.event?.title ?? "—"}</span>
                <span className="text-xs text-subtle"><When iso={e.createdAt} /></span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted">No playback errors reported.</p>
        )}
      </Panel>
    </>
  );
}
