import Link from "next/link";
import { ExternalLink, Radio, ShieldCheck, Tv } from "lucide-react";
import type { ChannelDTO, SourceSummaryDTO } from "@/lib/types";
import { HlsPlayer } from "@/components/player/hls-player";
import { EmptyState } from "@/components/ui/feedback";
import { ChannelCard, ChannelLogo, ChannelStatusPill } from "./channel-card";
import { cn } from "@/lib/cn";

type ChannelTexts = {
  title: string;
  subtitle: string;
  live: string;
  offline: string;
  unverified: string;
  official: string;
  format: string;
  country: string;
  language: string;
  rightsOfficial: string;
  rightsLicensed: string;
  lastVerified: string;
  all: string;
  empty: string;
  offlineHint: string;
  unverifiedHint: string;
  notice: string;
  back: string;
};

/** Sport chips + channel grid, shared by the website (/channels) and the Mini App (/tg/channels). */
export function ChannelDirectory({
  channels,
  sports,
  active,
  base,
  t,
  compact = false,
}: {
  channels: ChannelDTO[];
  sports: { slug: string; name: string }[];
  active?: string | null;
  base: string;
  t: ChannelTexts;
  compact?: boolean;
}) {
  const shown = active ? channels.filter((c) => c.sport.slug === active) : channels;
  return (
    <div className="space-y-5">
      {sports.length > 1 ? (
        <nav className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1" aria-label={t.title}>
          {[{ slug: "", name: t.all }, ...sports].map((s) => (
            <Link
              key={s.slug || "all"}
              href={s.slug ? `${base}?sport=${s.slug}` : base}
              aria-current={(active ?? "") === s.slug ? "page" : undefined}
              className={cn(
                "shrink-0 rounded-full border px-3 py-1.5 text-xs font-semibold",
                (active ?? "") === s.slug ? "border-accent-400 bg-accent-500/15 text-accent-200" : "border-line text-muted hover:text-fg",
              )}
            >
              {s.name}
            </Link>
          ))}
        </nav>
      ) : null}
      {shown.length ? (
        <div className={cn("grid gap-3", compact ? "grid-cols-1" : "sm:grid-cols-2 xl:grid-cols-3")}>
          {shown.map((c) => (
            <ChannelCard key={c.id} channel={c} href={`${base}/${c.slug}`} labels={t} />
          ))}
        </div>
      ) : (
        <EmptyState icon={<Tv className="size-5" />} title={t.empty} />
      )}
      <p className="flex items-start gap-2 text-xs text-muted">
        <ShieldCheck className="mt-0.5 size-3.5 shrink-0" />
        {t.notice}
      </p>
    </div>
  );
}

/** Player (only for a verified live channel) and the channel facts. */
export function ChannelStage({ channel, t, sources }: { channel: ChannelDTO; t: ChannelTexts; sources: SourceSummaryDTO[] }) {
  return channel.status === "LIVE" ? (
    <HlsPlayer eventId={channel.slug} apiBase={`/api/channels/${channel.slug}`} sources={sources} poster={<ChannelPoster channel={channel} />} />
  ) : (
    <div className="relative flex aspect-video w-full flex-col items-center justify-center gap-3 overflow-hidden rounded-[var(--radius-lg)] border border-line bg-ink-900 p-6 text-center" data-testid="channel-offline">
      <ChannelLogo channel={channel} size={72} />
      <ChannelStatusPill status={channel.status} labels={t} />
      <p className="max-w-md text-sm text-muted">{channel.status === "OFFLINE" ? t.offlineHint : t.unverifiedHint}</p>
    </div>
  );
}

function ChannelPoster({ channel }: { channel: ChannelDTO }) {
  return (
    <div className="absolute inset-0 flex items-center justify-center bg-gradient-to-br from-ink-800 to-ink-950">
      <ChannelLogo channel={channel} size={96} />
    </div>
  );
}

export function ChannelFacts({ channel, t, base }: { channel: ChannelDTO; t: ChannelTexts; base: string }) {
  const rows: [string, React.ReactNode][] = [
    [t.format, channel.format],
    [t.country, channel.country],
    [t.language, channel.language.toUpperCase()],
    [t.lastVerified, channel.lastVerifiedAt ? new Date(channel.lastVerifiedAt).toISOString().slice(0, 16).replace("T", " ") + " UTC" : "—"],
  ];
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <ChannelLogo channel={channel} size={48} />
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <ChannelStatusPill status={channel.status} labels={t} />
            <span className="truncate text-xs font-semibold uppercase tracking-wider text-muted">{channel.sport.name}</span>
          </div>
          <h1 className="mt-1 font-display text-2xl font-black leading-tight text-white">{channel.name}</h1>
        </div>
      </div>
      {channel.description ? <p className="text-sm text-fg/80">{channel.description}</p> : null}
      <dl className="surface grid grid-cols-2 gap-3 p-4 text-sm">
        {rows.map(([k, v]) => (
          <div key={k}>
            <dt className="text-xs text-muted">{k}</dt>
            <dd className="font-semibold text-white">{v}</dd>
          </div>
        ))}
      </dl>
      <p className="flex items-start gap-2 text-xs text-muted">
        <Radio className="mt-0.5 size-3.5 shrink-0" />
        <span>
          {channel.rights === "LICENSED" ? t.rightsLicensed : t.rightsOfficial} · {channel.providerName} ·{" "}
          <a href={channel.officialUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-accent-300 hover:underline">
            {t.official}
            <ExternalLink className="size-3" />
          </a>
        </span>
      </p>
      <Link href={base} className="inline-block text-sm font-semibold text-accent-300 hover:underline">
        ← {t.back}
      </Link>
    </div>
  );
}
