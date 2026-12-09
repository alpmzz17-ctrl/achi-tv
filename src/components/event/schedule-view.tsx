import { CalendarX2 } from "lucide-react";
import { EventRow } from "@/components/event/event-card";
import { ScheduleFilters } from "@/components/event/schedule-filters";
import { EmptyState } from "@/components/ui/feedback";
import { addDays, dayKey, formatDate } from "@/lib/format";
import { eventsForDays, todayKey } from "@/server/services/events";
import { listCategories, listCompetitions } from "@/server/services/categories";
import type { Dictionary } from "@/lib/i18n";
import type { Locale } from "@/lib/i18n/config";

export type ScheduleParams = { range?: string; date?: string; sport?: string; competition?: string };

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/** Resolves the requested window in the viewer's time zone. */
export function resolveRange(p: ScheduleParams, timeZone: string) {
  const today = todayKey(timeZone);
  if (p.range === "date" && p.date && DATE_RE.test(p.date)) return { range: "date" as const, from: p.date, days: 1, date: p.date };
  if (p.range === "tomorrow") return { range: "tomorrow" as const, from: addDays(today, 1), days: 1, date: "" };
  if (p.range === "week") return { range: "week" as const, from: today, days: 7, date: "" };
  return { range: "today" as const, from: today, days: 1, date: "" };
}

/** Schedule list grouped by local day. Shared by /schedule and /sport/[slug]. */
export async function ScheduleView({ params, locale, timezone, t, fixedSport, basePath = "/events" }: { params: ScheduleParams; locale: Locale; timezone: string; t: Dictionary; fixedSport?: string; basePath?: string }) {
  const r = resolveRange(params, timezone);
  const sport = fixedSport ?? (params.sport && /^[a-z0-9-]{1,60}$/.test(params.sport) ? params.sport : "");
  const competition = params.competition && /^[a-z0-9-]{1,80}$/.test(params.competition) ? params.competition : "";
  const [events, sports, competitions] = await Promise.all([
    eventsForDays(locale, timezone, r.from, r.days, { sport: sport || undefined, competition: competition || undefined }),
    listCategories(locale),
    listCompetitions(sport || undefined),
  ]);

  const groups = new Map<string, typeof events>();
  for (const e of events) {
    const k = dayKey(e.startsAt, timezone);
    groups.set(k, [...(groups.get(k) ?? []), e]);
  }

  return (
    <div className="space-y-8">
      <ScheduleFilters range={r.range} date={r.date} sport={sport} competition={competition} sports={sports} competitions={competitions.map((c) => ({ slug: c.slug, name: c.name }))} showSport={!fixedSport} />
      <p className="text-xs text-muted">
        {t.schedule.showingTz} <span className="font-semibold text-fg/80">{timezone.replace(/_/g, " ")}</span>
      </p>
      {groups.size ? (
        <div className="space-y-10">
          {[...groups.entries()].map(([day, list]) => (
            <section key={day} aria-label={day}>
              <h2 className="sticky top-16 z-20 -mx-1 mb-3 bg-ink-950/90 px-1 py-2 font-display text-sm font-bold uppercase tracking-wider text-fg/80 backdrop-blur">
                {formatDate(`${day}T12:00:00Z`, locale, "UTC", { weekday: "long", day: "numeric", month: "long" })}
                <span className="ml-2 text-xs font-semibold text-muted">{list.length}</span>
              </h2>
              <div className="space-y-2">
                {list.map((e) => (
                  <EventRow key={e.id} event={e} href={`${basePath}/${e.slug}`} />
                ))}
              </div>
            </section>
          ))}
        </div>
      ) : (
        <EmptyState icon={<CalendarX2 className="size-6" />} title={t.common.noResults} body={t.schedule.empty} />
      )}
    </div>
  );
}
