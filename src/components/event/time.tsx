"use client";

import { useEffect, useState } from "react";
import { useI18n } from "@/components/providers";
import { countdownParts, formatDate, formatDateTime, formatTime } from "@/lib/format";
import { cn } from "@/lib/cn";

/** Event time in the viewer's time zone. */
export function EventTime({ iso, mode = "datetime", className }: { iso: string; mode?: "time" | "date" | "datetime"; className?: string }) {
  const { locale, timezone } = useI18n();
  const text = mode === "time" ? formatTime(iso, locale, timezone) : mode === "date" ? formatDate(iso, locale, timezone) : formatDateTime(iso, locale, timezone);
  return (
    <time dateTime={iso} className={className} suppressHydrationWarning>
      {text}
    </time>
  );
}

function useNow(intervalMs = 1000) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(id);
  }, [intervalMs]);
  return now;
}

/** Live countdown to kick-off. Rendered only on the client to avoid hydration drift. */
export function Countdown({ iso, variant = "inline", className }: { iso: string; variant?: "inline" | "blocks"; className?: string }) {
  const { t } = useI18n();
  const now = useNow();
  if (now === null) return <span className={cn("inline-block h-5 w-24", className)} aria-hidden />;
  const p = countdownParts(iso, now);
  if (p.total <= 0) return null;
  if (variant === "blocks") {
    const blocks = [
      ...(p.days > 0 ? [[p.days, t.common.days] as const] : []),
      [p.hours, t.common.hours] as const,
      [p.minutes, t.common.minutes] as const,
      [p.seconds, t.common.seconds] as const,
    ];
    return (
      <div className={cn("flex items-end gap-2", className)} role="timer" aria-label={t.common.startsIn}>
        {blocks.map(([v, unit], i) => (
          <div key={i} className="flex min-w-14 flex-col items-center rounded-[var(--radius-md)] border border-line bg-black/30 px-2.5 py-2 backdrop-blur">
            <span className="font-display text-2xl font-bold tabular-nums leading-none">{String(v).padStart(2, "0")}</span>
            <span className="mt-1 text-[10px] font-semibold uppercase tracking-wider text-muted">{unit}</span>
          </div>
        ))}
      </div>
    );
  }
  const parts = p.days > 0 ? `${p.days}${t.common.days} ${p.hours}${t.common.hours}` : p.hours > 0 ? `${p.hours}${t.common.hours} ${p.minutes}${t.common.minutes}` : `${p.minutes}${t.common.minutes} ${String(p.seconds).padStart(2, "0")}${t.common.seconds}`;
  return (
    <span className={cn("tabular-nums", className)} role="timer">
      {parts}
    </span>
  );
}
