"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Radio, Search } from "lucide-react";
import { useI18n } from "@/components/providers";
import { EventGrid } from "@/components/event/event-card";
import { EmptyState } from "@/components/ui/feedback";
import { Input, Select } from "@/components/ui/form";
import { SportIcon } from "@/components/sport-icon";
import { cn } from "@/lib/cn";
import type { EventCardDTO, SportDTO } from "@/lib/types";

/** Client-side filtering of the (small) live set; the list refreshes from the server every 30 s. */
export function LiveBrowser({ events, sports, initialSport }: { events: EventCardDTO[]; sports: SportDTO[]; initialSport?: string }) {
  const { t } = useI18n();
  const router = useRouter();
  const [q, setQ] = useState("");
  const [sport, setSport] = useState(initialSport ?? "");
  const [competition, setCompetition] = useState("");
  const [sort, setSort] = useState<"popularity" | "startTime">("popularity");

  useEffect(() => {
    const id = setInterval(() => router.refresh(), 30_000);
    return () => clearInterval(id);
  }, [router]);

  const competitions = useMemo(() => {
    const map = new Map<string, string>();
    for (const e of events) if (e.competition && (!sport || e.sport.slug === sport)) map.set(e.competition.slug, e.competition.name);
    return [...map.entries()].sort((a, b) => a[1].localeCompare(b[1]));
  }, [events, sport]);

  const filtered = useMemo(() => {
    const needle = q.trim().toLocaleLowerCase();
    const list = events.filter((e) => {
      if (sport && e.sport.slug !== sport) return false;
      if (competition && e.competition?.slug !== competition) return false;
      if (!needle) return true;
      const hay = [e.title, e.competition?.name, e.sport.name, ...e.participants.map((p) => p.name)].join(" ").toLocaleLowerCase();
      return hay.includes(needle);
    });
    return [...list].sort((a, b) => (sort === "popularity" ? b.viewCount - a.viewCount : a.startsAt.localeCompare(b.startsAt)));
  }, [events, q, sport, competition, sort]);

  const liveSports = sports.filter((s) => events.some((e) => e.sport.slug === s.slug));

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t.live.searchPlaceholder} className="pl-9" aria-label={t.live.searchPlaceholder} type="search" />
        </div>
        <div className="grid grid-cols-2 gap-3 lg:flex">
          <Select value={competition} onChange={(e) => setCompetition(e.target.value)} aria-label={t.common.competition} className="lg:w-56">
            <option value="">{t.common.allCompetitions}</option>
            {competitions.map(([slug, name]) => (
              <option key={slug} value={slug}>
                {name}
              </option>
            ))}
          </Select>
          <Select value={sort} onChange={(e) => setSort(e.target.value as typeof sort)} aria-label={t.common.sortBy} className="lg:w-44">
            <option value="popularity">{t.common.popularity}</option>
            <option value="startTime">{t.common.startTime}</option>
          </Select>
        </div>
      </div>

      <div className="scrollbar-none -mx-4 flex gap-2 overflow-x-auto px-4 md:mx-0 md:flex-wrap md:px-0" role="tablist" aria-label={t.common.sport}>
        {[{ slug: "", name: t.common.allSports, icon: "" }, ...liveSports].map((s) => {
          const active = sport === s.slug;
          const count = s.slug ? events.filter((e) => e.sport.slug === s.slug).length : events.length;
          return (
            <button
              key={s.slug || "all"}
              role="tab"
              aria-selected={active}
              onClick={() => {
                setSport(s.slug);
                setCompetition("");
              }}
              className={cn(
                "inline-flex h-9 shrink-0 items-center gap-2 rounded-full border px-3.5 text-sm font-semibold transition-colors",
                active ? "border-accent bg-accent/15 text-white" : "border-line text-fg/75 hover:border-line-strong hover:text-white",
              )}
            >
              {s.icon ? <SportIcon icon={s.icon} className="size-4" /> : null}
              {s.name}
              <span className="text-xs text-muted">{count}</span>
            </button>
          );
        })}
      </div>

      {filtered.length ? <EventGrid events={filtered} /> : <EmptyState icon={<Radio className="size-6" />} title={t.common.noResults} body={events.length ? t.live.empty : t.home.liveNowEmpty} />}
    </div>
  );
}
