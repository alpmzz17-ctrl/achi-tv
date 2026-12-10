import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import type { EventStatus, StreamHealth } from "@/lib/types";

type Tone = "neutral" | "accent" | "live" | "success" | "warning" | "danger";

const tones: Record<Tone, string> = {
  neutral: "bg-white/[0.06] text-muted border-line",
  accent: "bg-accent/12 text-accent-300 border-accent/25",
  live: "bg-live text-white border-transparent",
  success: "bg-success/12 text-success border-success/25",
  warning: "bg-warning/12 text-warning border-warning/25",
  danger: "bg-danger/12 text-danger border-danger/25",
};

export function Badge({ tone = "neutral", className, children }: { tone?: Tone; className?: string; children: ReactNode }) {
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-[0.08em]", tones[tone], className)}>
      {children}
    </span>
  );
}

export function LiveBadge({ label = "LIVE", className }: { label?: string; className?: string }) {
  return (
    <Badge tone="live" className={className}>
      <span className="relative flex size-1.5">
        <span className="absolute inline-flex size-full rounded-full bg-white animate-live-pulse" />
        <span className="relative inline-flex size-1.5 rounded-full bg-white" />
      </span>
      {label}
    </Badge>
  );
}

const statusTone: Record<EventStatus, Tone> = {
  SCHEDULED: "accent",
  LIVE: "live",
  HALF_TIME: "live",
  SUSPENDED: "warning",
  FINISHED: "neutral",
  CANCELLED: "danger",
  POSTPONED: "warning",
};

/** Single badge for every event status; the label always comes from `t.status[status]`. */
export function StatusBadge({ status, label }: { status: EventStatus; label: string }) {
  if (status === "LIVE" || status === "HALF_TIME") return <LiveBadge label={label} />;
  return <Badge tone={statusTone[status]}>{label}</Badge>;
}

/**
 * Localized badge for an event status. The only place that turns a status code into a badge:
 * LIVE uses the short broadcast label ("LIVE" / "JONLI" / "В ЭФИРЕ"), every other code `t.status`.
 */
export function EventStatusBadge({ status, t }: { status: EventStatus; t: { status: Record<EventStatus, string>; player: { live: string } } }) {
  return <StatusBadge status={status} label={status === "LIVE" ? t.player.live : t.status[status]} />;
}

const healthTone: Record<StreamHealth, Tone> = { UNKNOWN: "neutral", ONLINE: "success", DEGRADED: "warning", OFFLINE: "danger" };

export function HealthBadge({ health, label }: { health: StreamHealth; label: string }) {
  return (
    <Badge tone={healthTone[health]}>
      <span className={cn("size-1.5 rounded-full", health === "ONLINE" ? "bg-success" : health === "DEGRADED" ? "bg-warning" : health === "OFFLINE" ? "bg-danger" : "bg-subtle")} />
      {label}
    </Badge>
  );
}
