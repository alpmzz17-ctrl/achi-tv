import Link from "next/link";
import { ExternalLink, Tv } from "lucide-react";
import { AdminHeader, Pill, Table, Td, When } from "@/components/admin/kit";
import { ChannelFormButton, ChannelPublishToggle, DeleteChannelButton } from "@/components/admin/channel-manager";
import { HealthCheckButton } from "@/components/admin/stream-actions";
import { HealthBadge } from "@/components/ui/badge";
import { requirePagePermission } from "@/server/auth/current-user";
import { hasPermission } from "@/server/auth/rbac";
import { adminListChannels } from "@/server/services/channels";
import { listAdminCategories } from "@/server/services/admin/catalog";
import { listSources } from "@/server/services/admin/streams";
import { pickLocalized } from "@/lib/i18n/config";
import { getAdminI18n } from "@/server/admin-i18n";

export async function generateMetadata() {
  return { title: (await getAdminI18n()).at("Live channels") };
}

const RIGHTS_TONE = { OFFICIAL_EMBED: "success", LICENSED: "success", PENDING: "warning", REJECTED: "danger" } as const;

export default async function ChannelsAdminPage() {
  const user = await requirePagePermission("streams:read");
  const canWrite = hasPermission(user.permissions, "streams:write");
  const { at, t, locale } = await getAdminI18n();
  const [channels, categories, sources] = await Promise.all([adminListChannels(), listAdminCategories(), listSources()]);
  const sports = categories.map((c) => ({ id: c.id, name: pickLocalized(c.names, locale) }));
  const sportName = Object.fromEntries(sports.map((s) => [s.id, s.name]));
  const sourceOptions = sources.map((s) => ({ id: s.id, name: `${s.name} · ${s.kind}` }));
  const RIGHTS = {
    OFFICIAL_EMBED: at("Official embed"),
    LICENSED: at("Licensed"),
    PENDING: at("Pending review"),
    REJECTED: at("Rejected"),
  };
  return (
    <>
      <AdminHeader
        title={at("Live channels")}
        description={at("24/7 sports channels shown on the website, the Mini App and the bot. A channel is visible only when it is published, its rights are official or licensed, and its stream source is enabled, licensed and passed its last automatic check.")}
        actions={canWrite ? <ChannelFormButton sports={sports} sources={sourceOptions}>{at("New channel")}</ChannelFormButton> : null}
      />
      <Table
        head={[at("Channel"), t.common.sport, at("Country / language"), at("Format"), at("Health"), at("Rights"), at("Last verified"), at("Last played"), at("Published"), ""]}
        empty={at("No channels yet.")}
      >
        {channels.map((c) => (
          <tr key={c.id} className="hover:bg-white/[0.02]">
            <Td>
              <div className="flex min-w-[13rem] items-center gap-3">
                {c.logoUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={c.logoUrl} alt="" width={32} height={32} referrerPolicy="no-referrer" className="size-8 shrink-0 rounded-full border border-line object-cover" />
                ) : (
                  <span className="flex size-8 shrink-0 items-center justify-center rounded-full border border-line text-muted">
                    <Tv className="size-4" />
                  </span>
                )}
                <div className="min-w-0">
                  <Link href={`/channels/${c.slug}`} target="_blank" className="font-semibold text-white hover:text-accent-300">
                    {c.name}
                  </Link>
                  <p className="flex items-center gap-1 text-xs text-muted">
                    {c.sourceId ? (
                      <Link href={`/admin/streams/${c.sourceId}`} className="hover:text-fg">
                        {c.sourceName}
                      </Link>
                    ) : (
                      at("no source")
                    )}
                    <a href={c.officialUrl} target="_blank" rel="noopener noreferrer" aria-label={at("Official source URL")} className="hover:text-fg">
                      <ExternalLink className="size-3" />
                    </a>
                  </p>
                </div>
              </div>
            </Td>
            <Td className="text-sm">{sportName[c.sportId] ?? c.sportSlug}</Td>
            <Td className="font-mono text-xs text-muted">
              {c.country} · {c.language}
            </Td>
            <Td className="text-xs">{c.format ?? "—"}</Td>
            <Td>
              {c.health ? <HealthBadge health={c.health} label={t.player.health[c.health]} /> : <Pill>{at("none")}</Pill>}
              {c.lastError ? <p className="mt-1 max-w-[16rem] truncate text-[11px] text-subtle" title={c.lastError}>{c.lastError}</p> : null}
            </Td>
            <Td>
              <Pill tone={RIGHTS_TONE[c.rights]}>{RIGHTS[c.rights]}</Pill>
              {!c.licensed && c.sourceId ? <p className="mt-1 text-[11px] text-danger">{at("no valid license")}</p> : null}
            </Td>
            <Td className="text-xs text-muted">{c.lastVerifiedAt ? <When iso={c.lastVerifiedAt} /> : at("never")}</Td>
            <Td className="text-xs text-muted">
              {c.lastPlayedAt ? <When iso={c.lastPlayedAt} /> : at("never")}
              <span className="block tabular-nums text-subtle">{c.viewCount}</span>
            </Td>
            <Td>
              {canWrite ? <ChannelPublishToggle channel={c} /> : c.isPublished ? <Pill tone="success">{at("yes")}</Pill> : <Pill>{at("no")}</Pill>}
              {c.isPublished && !c.visible ? <p className="mt-1 text-[11px] text-warning">{at("hidden: source not licensed or disabled")}</p> : null}
            </Td>
            <Td>
              {canWrite ? (
                <div className="flex items-center justify-end gap-2">
                  {c.sourceId ? <HealthCheckButton id={c.sourceId} /> : null}
                  <ChannelFormButton initial={c} sports={sports} sources={sourceOptions}>
                    {at("Edit")}
                  </ChannelFormButton>
                  <DeleteChannelButton id={c.id} name={c.name} />
                </div>
              ) : null}
            </Td>
          </tr>
        ))}
      </Table>
    </>
  );
}
