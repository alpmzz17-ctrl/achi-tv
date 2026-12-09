"use client";

import { useTransition } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { CalendarDays, Globe2 } from "lucide-react";
import { useI18n } from "@/components/providers";
import { Input, Select } from "@/components/ui/form";
import { Spinner } from "@/components/ui/feedback";
import { cn } from "@/lib/cn";
import type { SportDTO } from "@/lib/types";

const COMMON_TIMEZONES = ["Asia/Tashkent", "Asia/Almaty", "Asia/Dubai", "Europe/Istanbul", "Europe/Moscow", "Europe/London", "Europe/Berlin", "America/New_York", "UTC"];

export function ScheduleFilters({
  range,
  date,
  sport,
  competition,
  sports,
  competitions,
  showSport = true,
}: {
  range: "today" | "tomorrow" | "week" | "date";
  date: string;
  sport: string;
  competition: string;
  sports: SportDTO[];
  competitions: { slug: string; name: string }[];
  showSport?: boolean;
}) {
  const { t, timezone } = useI18n();
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [pending, start] = useTransition();

  const update = (patch: Record<string, string | null>) => {
    const next = new URLSearchParams(params.toString());
    for (const [k, v] of Object.entries(patch)) {
      if (v) next.set(k, v);
      else next.delete(k);
    }
    start(() => router.push(`${pathname}?${next.toString()}`, { scroll: false }));
  };

  const setTimezone = (tz: string) => {
    document.cookie = `achi_tz=${encodeURIComponent(tz)}; path=/; max-age=31536000; samesite=lax`;
    start(() => router.refresh());
  };

  const tzOptions = COMMON_TIMEZONES.includes(timezone) ? COMMON_TIMEZONES : [timezone, ...COMMON_TIMEZONES];
  const tabs = [
    { key: "today", label: t.common.today },
    { key: "tomorrow", label: t.common.tomorrow },
    { key: "week", label: t.common.thisWeek },
  ] as const;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <div className="inline-flex rounded-[var(--radius-md)] border border-line bg-ink-850 p-1" role="tablist">
          {tabs.map((tab) => (
            <button
              key={tab.key}
              role="tab"
              aria-selected={range === tab.key}
              onClick={() => update({ range: tab.key, date: null })}
              className={cn("h-8 rounded-[var(--radius-sm)] px-3.5 text-sm font-semibold transition-colors", range === tab.key ? "bg-accent text-white" : "text-muted hover:text-fg")}
            >
              {tab.label}
            </button>
          ))}
        </div>
        <label className="relative inline-flex items-center">
          <span className="sr-only">{t.common.pickDate}</span>
          <CalendarDays className="pointer-events-none absolute left-3 size-4 text-muted" />
          <Input type="date" value={range === "date" ? date : ""} onChange={(e) => update({ range: e.target.value ? "date" : "today", date: e.target.value || null })} className={cn("h-10 w-44 pl-9", range === "date" && "border-accent")} />
        </label>
        {pending ? <Spinner className="ml-1" /> : null}
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        {showSport ? (
          <Select value={sport} onChange={(e) => update({ sport: e.target.value || null, competition: null })} aria-label={t.common.sport}>
            <option value="">{t.common.allSports}</option>
            {sports.map((s) => (
              <option key={s.slug} value={s.slug}>
                {s.name}
              </option>
            ))}
          </Select>
        ) : null}
        <Select value={competition} onChange={(e) => update({ competition: e.target.value || null })} aria-label={t.common.competition}>
          <option value="">{t.common.allCompetitions}</option>
          {competitions.map((c) => (
            <option key={c.slug} value={c.slug}>
              {c.name}
            </option>
          ))}
        </Select>
        <label className="relative block">
          <span className="sr-only">{t.common.timezone}</span>
          <Globe2 className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
          <Select value={timezone} onChange={(e) => setTimezone(e.target.value)} className="pl-9" aria-label={t.common.timezone}>
            {tzOptions.map((tz) => (
              <option key={tz} value={tz}>
                {tz.replace(/_/g, " ")}
              </option>
            ))}
          </Select>
        </label>
      </div>
    </div>
  );
}
