import Link from "next/link";
import { ExternalLink } from "lucide-react";
import { AdminHeader, Panel, Pill, Table, Td, When } from "@/components/admin/kit";
import { DeleteFeedButton, FeedFormButton, FeedSyncButton, FeedToggle, type FeedValue, type ProviderOption } from "@/components/admin/feed-manager";
import { requirePagePermission } from "@/server/auth/current-user";
import { hasPermission } from "@/server/auth/rbac";
import { listAdminCategories } from "@/server/services/admin/catalog";
import { listFeeds, providerOverview } from "@/server/services/admin/feeds";
import { pickLocalized } from "@/lib/i18n/config";
import { getAdminI18n } from "@/server/admin-i18n";

export async function generateMetadata() {
  return { title: (await getAdminI18n()).at("Providers & data feeds") };
}

export default async function ProvidersPage() {
  const user = await requirePagePermission("providers:read");
  const canWrite = hasPermission(user.permissions, "providers:write");
  const { at, t, locale } = await getAdminI18n();
  const [overview, feeds, categories] = await Promise.all([providerOverview(), listFeeds(), listAdminCategories()]);
  const sports = categories.map((c) => ({ id: c.id, slug: c.slug, name: pickLocalized(c.names, locale) }));
  const providers: ProviderOption[] = overview.data.map((p) => ({ id: p.id, label: p.label, configured: p.configured, sports: p.sports, minIntervalMinutes: p.minIntervalMinutes, presets: p.presets }));

  return (
    <>
      <AdminHeader
        title={at("Providers & data feeds")}
        description={at("Sports-data providers fill the schedule, live status and scores. Video comes only from licensed stream sources attached to events. API keys are read from server environment variables and never shown here.")}
        actions={canWrite ? <FeedFormButton providers={providers} sports={sports}>{at("Follow competition")}</FeedFormButton> : null}
      />

      {!overview.syncEnabled ? <p className="mb-4 rounded-[var(--radius-md)] border border-warning/30 bg-warning/10 p-3 text-sm text-warning">{at("Automatic sync is switched off (DATA_SYNC_ENABLED=false). Manual “Sync now” still works.")}</p> : null}

      <Table head={[at("Feed"), at("Provider"), t.common.sport, at("Last sync"), t.admin.events, at("Enabled"), ""]} empty={at("No competitions followed yet. Use “Follow competition” to import fixtures from a provider.")}>
        {feeds.map((f) => {
          const value: FeedValue & { id: string } = {
            id: f.id,
            name: f.name,
            provider: f.provider as FeedValue["provider"],
            competitionRef: f.competitionRef,
            season: f.season ?? "",
            sportId: f.sportId,
            isEnabled: f.isEnabled,
            autoPublish: f.autoPublish,
            syncIntervalMinutes: f.syncIntervalMinutes,
            liveIntervalMinutes: f.liveIntervalMinutes,
            daysBack: f.daysBack,
            daysAhead: f.daysAhead,
          };
          return (
            <tr key={f.id} className="align-top hover:bg-white/[0.02]">
              <Td>
                <p className="font-semibold text-white">{f.name}</p>
                <p className="font-mono text-xs text-muted">
                  ref {f.competitionRef}
                  {f.season ? ` · ${f.season}` : ""} · {at("every {n} min ({live} live)", { n: f.syncIntervalMinutes, live: f.liveIntervalMinutes })}{f.autoPublish ? "" : ` · ${at("drafts")}`}
                </p>
              </Td>
              <Td>
                {f.providerLabel}
                {!f.providerConfigured ? (
                  <p className="mt-1">
                    <Pill tone="warning">{at("needs API key")}</Pill>
                  </p>
                ) : null}
              </Td>
              <Td>{f.sportName}</Td>
              <Td className="text-xs">
                {f.lastRun ? (
                  <>
                    {f.lastRun.ok ? <Pill tone="success">{at("ok")}</Pill> : <Pill tone="danger">{at("failed")}</Pill>} <When iso={f.lastRun.startedAt} />
                    <p className="mt-1 text-muted">
                      {at("{fetched} fetched · {created} new · {updated} updated · {requests} req", { fetched: f.lastRun.fetched, created: f.lastRun.created, updated: f.lastRun.updated, requests: f.lastRun.requests })}
                    </p>
                    {f.lastRun.error ? <p className="mt-1 max-w-xs text-warning">{at(f.lastRun.error)}</p> : null}
                  </>
                ) : (
                  <span className="text-muted">{at("never")}</span>
                )}
              </Td>
              <Td className="tabular-nums">{f.eventCount}</Td>
              <Td>
                <FeedToggle feed={value} disabled={!canWrite} />
              </Td>
              <Td>
                {canWrite ? (
                  <div className="flex flex-wrap justify-end gap-2">
                    <FeedSyncButton id={f.id} />
                    <FeedFormButton providers={providers} sports={sports} initial={value}>
                      {at("Edit")}
                    </FeedFormButton>
                    <DeleteFeedButton id={f.id} name={f.name} />
                  </div>
                ) : null}
              </Td>
            </tr>
          );
        })}
      </Table>

      <h2 className="mb-3 mt-10 font-display text-lg font-bold text-white">{at("Sports-data providers")}</h2>
      <div className="grid gap-4 lg:grid-cols-3">
        {overview.data.map((p) => (
          <Panel
            key={p.id}
            title={p.label}
            actions={p.configured ? <Pill tone="success">{at("configured")}</Pill> : <Pill tone="warning">{p.keyRequired ? at("needs API key") : at("free key")}</Pill>}
          >
            <div className="space-y-3 text-sm">
              <p className="text-muted">{at(p.configurationNote)}</p>
              <p>
                <span className="text-xs font-semibold uppercase tracking-wider text-subtle">{t.search.sports}</span>
                <br />
                {p.sports.join(", ")}
              </p>
              <p>
                <span className="text-xs font-semibold uppercase tracking-wider text-subtle">{at("Free")}</span>
                <br />
                {at(p.freeTier)}
              </p>
              <p>
                <span className="text-xs font-semibold uppercase tracking-wider text-subtle">{at("Paid")}</span>
                <br />
                {at(p.paidTier)}
              </p>
              <ul className="list-disc space-y-1 pl-4 text-xs text-muted">
                {p.limitations.map((l) => (
                  <li key={l}>{at(l)}</li>
                ))}
              </ul>
              <p className="text-xs text-muted">
                {p.keyEnv ? (
                  <>
                    Env: <code className="font-mono text-fg">{p.keyEnv}</code> ·{" "}
                  </>
                ) : null}
                {at("last 24 h: {requests} requests in {runs} runs", { requests: p.requests24h, runs: p.runs24h })}
                {p.dailyRequestBudget ? ` ${at("(budget {n}/day)", { n: p.dailyRequestBudget })}` : ""}
              </p>
              <div className="flex flex-wrap gap-3 text-xs font-semibold">
                <a className="inline-flex items-center gap-1 text-accent-300 hover:underline" href={p.docsUrl} target="_blank" rel="noreferrer">
                  {at("Docs")} <ExternalLink className="size-3" />
                </a>
                <a className="inline-flex items-center gap-1 text-accent-300 hover:underline" href={p.signupUrl} target="_blank" rel="noreferrer">
                  {at("Get a key")} <ExternalLink className="size-3" />
                </a>
              </div>
            </div>
          </Panel>
        ))}
      </div>

      <h2 className="mb-3 mt-10 font-display text-lg font-bold text-white">{at("Video providers")}</h2>
      <Panel>
        <p className="mb-4 text-sm text-muted">
          {at("Video integrations deliver streams that ACHİ TV is licensed to show. Add them under Streams, record the licence, then attach the source to an event.")}{" "}
          <Link href="/admin/streams" className="text-accent-300 hover:underline">
            {t.admin.streams} →
          </Link>
        </p>
        <ul className="divide-y divide-line text-sm">
          {overview.video.map((v) => (
            <li key={v.kind} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-2">
              <span className="w-56 font-semibold text-white">{at(v.label)}</span>
              <span className="min-w-0 flex-1 text-muted">{at(v.needs)}</span>
              {v.env ? <Pill tone={v.available ? "success" : "warning"}>{v.available ? at("{env} set", { env: v.env }) : at("set {env}", { env: v.env })}</Pill> : <Pill>{at("ready")}</Pill>}
            </li>
          ))}
        </ul>
      </Panel>
    </>
  );
}
