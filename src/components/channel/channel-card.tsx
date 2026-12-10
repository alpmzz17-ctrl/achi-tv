import Link from "next/link";
import { Tv } from "lucide-react";
import type { ChannelDTO, ChannelStatus } from "@/lib/types";
import { SportIcon } from "@/components/sport-icon";
import { cn } from "@/lib/cn";

type Labels = { live: string; offline: string; unverified: string };

export function ChannelStatusPill({ status, labels, className }: { status: ChannelStatus; labels: Labels; className?: string }) {
  const text = status === "LIVE" ? labels.live : status === "OFFLINE" ? labels.offline : labels.unverified;
  return (
    <span
      data-status={status}
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider",
        status === "LIVE" ? "bg-live/15 text-live" : status === "OFFLINE" ? "bg-white/5 text-muted" : "bg-warning/10 text-warning",
        className,
      )}
    >
      {status === "LIVE" ? <span className="size-1.5 animate-live-pulse rounded-full bg-live" /> : null}
      {text}
    </span>
  );
}

/** The broadcaster's own channel mark; a neutral TV glyph when none is recorded. */
export function ChannelLogo({ channel, size = 56 }: { channel: Pick<ChannelDTO, "logoUrl" | "name">; size?: number }) {
  return channel.logoUrl ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={channel.logoUrl} alt={channel.name} width={size} height={size} loading="lazy" referrerPolicy="no-referrer" className="shrink-0 rounded-full border border-line bg-ink-800 object-cover" style={{ width: size, height: size }} />
  ) : (
    <span className="flex shrink-0 items-center justify-center rounded-full border border-line bg-ink-800 text-muted" style={{ width: size, height: size }}>
      <Tv className="size-1/2" />
    </span>
  );
}

export function ChannelCard({ channel, href, labels }: { channel: ChannelDTO; href: string; labels: Labels }) {
  return (
    <Link
      href={href}
      data-testid="channel-card"
      className={cn("surface group flex items-center gap-4 p-4 transition hover:border-line-strong", channel.status === "OFFLINE" && "opacity-70")}
    >
      <ChannelLogo channel={channel} />
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <ChannelStatusPill status={channel.status} labels={labels} />
          <span className="inline-flex items-center gap-1 truncate text-[11px] font-semibold uppercase tracking-wider text-muted">
            <SportIcon icon={channel.sport.icon ?? "trophy"} className="size-3.5" />
            {channel.sport.name}
          </span>
        </div>
        <p className="mt-1 truncate font-display text-base font-bold text-white group-hover:text-accent-300">{channel.name}</p>
        <p className="truncate text-xs text-muted">
          {channel.country} · {channel.language.toUpperCase()} · {channel.format}
        </p>
      </div>
    </Link>
  );
}
