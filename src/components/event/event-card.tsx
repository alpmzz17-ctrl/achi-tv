"use client";

import Link from "next/link";
import { Eye, Play } from "lucide-react";
import { useI18n } from "@/components/providers";
import { EventStatusBadge } from "@/components/ui/badge";
import { isInPlay, isOngoing, showsScore } from "@/lib/status";
import { SportIcon } from "@/components/sport-icon";
import { countLabel } from "@/lib/format";
import { cn } from "@/lib/cn";
import type { EventCardDTO } from "@/lib/types";
import { EventArtwork } from "./artwork";
import { Countdown, EventTime } from "./time";
import { FavoriteButton, ReminderButton } from "./actions";

export function Competitors({ event, className }: { event: EventCardDTO; className?: string }) {
  const home = event.participants.find((p) => p.side === "HOME");
  const away = event.participants.find((p) => p.side === "AWAY");
  if (!home || !away) return null;
  const hasScore = home.score != null && away.score != null && showsScore(event.status);
  return (
    <div className={cn("flex items-center gap-2 text-sm text-fg/85", className)}>
      <span className="truncate">{home.name}</span>
      {hasScore ? (
        <span className="rounded bg-white/10 px-1.5 font-display font-bold tabular-nums text-white">
          {home.score}:{away.score}
        </span>
      ) : (
        <span className="text-subtle">—</span>
      )}
      <span className="truncate">{away.name}</span>
    </div>
  );
}

/** Grid card used across Live, Upcoming, category and search pages. */
export function EventCard({ event, href, showReminder = true, priority }: { event: EventCardDTO; href?: string; showReminder?: boolean; priority?: boolean }) {
  const { t, locale } = useI18n();
  const link = href ?? `/events/${event.slug}`;
  const live = isInPlay(event.status);
  const watchable = isOngoing(event.status) && event.hasStream;
  return (
    <article className="group relative flex flex-col overflow-hidden rounded-[var(--radius-lg)] border border-line bg-ink-850 shadow-[var(--shadow-card)] transition-[border-color,transform] duration-200 hover:-translate-y-0.5 hover:border-line-strong">
      <Link href={link} className="absolute inset-0 z-10" aria-label={event.title} />
      <div className="relative aspect-video">
        <EventArtwork event={event} className="absolute inset-0 transition-transform duration-500 group-hover:scale-[1.03]" priority={priority} />
        <div className="absolute inset-0 bg-gradient-to-t from-ink-850 via-ink-850/10 to-transparent" />
        <div className="absolute left-3 top-3 z-20 flex items-center gap-2">
          <EventStatusBadge status={event.status} t={t} />
          {event.status === "LIVE" && event.statusDetail ? <span className="rounded bg-black/70 px-1.5 py-0.5 font-display text-[11px] font-bold tabular-nums text-white">{event.statusDetail}</span> : null}
        </div>
        <div className="absolute right-3 top-3 z-20">
          <FavoriteButton eventId={event.id} compact />
        </div>
        {watchable ? (
          <div className="absolute inset-0 z-[5] flex items-center justify-center opacity-0 transition-opacity group-hover:opacity-100">
            <span className="flex size-12 items-center justify-center rounded-full bg-live text-white shadow-lg">
              <Play className="ml-0.5 size-5 fill-current" />
            </span>
          </div>
        ) : null}
      </div>
      <div className="flex flex-1 flex-col gap-2 p-4 pt-3">
        <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted">
          <SportIcon icon={event.sport.icon} className="size-3.5" />
          <span className="truncate">{event.competition?.name ?? event.sport.name}</span>
        </div>
        <h3 className="line-clamp-2 font-display text-[15px] font-bold leading-snug text-white">{event.title}</h3>
        <Competitors event={event} />
        <div className="mt-auto flex items-center justify-between gap-2 pt-2 text-xs text-muted">
          {live ? (
            <span className="flex items-center gap-1.5">
              <Eye className="size-3.5" />
              {countLabel(event.viewCount, locale, t.common.views)}
            </span>
          ) : event.status === "SCHEDULED" ? (
            <span className="flex flex-col">
              <EventTime iso={event.startsAt} className="text-fg/80" />
              <span className="text-[11px]">
                {t.common.startsIn} <Countdown iso={event.startsAt} />
              </span>
            </span>
          ) : (
            <EventTime iso={event.startsAt} />
          )}
          {event.status === "SCHEDULED" && showReminder ? (
            <div className="relative z-20">
              <ReminderButton eventId={event.id} size="sm" />
            </div>
          ) : watchable ? (
            <span className="relative z-20 inline-flex h-8 items-center gap-1.5 rounded-[var(--radius-sm)] bg-live px-3 text-[13px] font-semibold text-white">
              <Play className="size-3.5 fill-current" />
              {t.common.watch}
            </span>
          ) : isOngoing(event.status) ? (
            <span className="relative z-20 inline-flex h-8 items-center rounded-[var(--radius-sm)] border border-line-strong px-3 text-[12px] font-semibold text-fg/80">{event.liveData ? t.common.noBroadcast : t.event.videoNone}</span>
          ) : null}
        </div>
      </div>
    </article>
  );
}

/** Dense list row used by the schedule. */
export function EventRow({ event, href }: { event: EventCardDTO; href?: string }) {
  const { t } = useI18n();
  const live = isInPlay(event.status);
  const home = event.participants.find((p) => p.side === "HOME");
  const away = event.participants.find((p) => p.side === "AWAY");
  const score = showsScore(event.status) && home?.score != null && away?.score != null ? `${home.score}:${away.score}` : null;
  return (
    <article className="group relative flex items-center gap-3 rounded-[var(--radius-md)] border border-line bg-ink-850 p-3 transition-colors hover:border-line-strong md:gap-5 md:p-4">
      <Link href={href ?? `/events/${event.slug}`} className="absolute inset-0 z-10" aria-label={event.title} />
      <div className="w-14 shrink-0 text-center md:w-16">
        {live ? <EventStatusBadge status={event.status} t={t} /> : <EventTime iso={event.startsAt} mode="time" className="font-display text-lg font-bold tabular-nums" />}
        {event.status === "LIVE" && event.statusDetail ? <p className="mt-1 font-display text-[11px] font-bold tabular-nums text-live">{event.statusDetail}</p> : null}
      </div>
      <div className="hidden size-10 shrink-0 items-center justify-center rounded-[var(--radius-md)] bg-white/[0.04] sm:flex" style={{ color: event.sport.accent ?? undefined }}>
        <SportIcon icon={event.sport.icon} className="size-5" />
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate text-[11px] font-semibold uppercase tracking-wider text-muted">{event.competition?.name ?? event.sport.name}</p>
        <h3 className="truncate font-display text-[15px] font-bold text-white">{event.title}</h3>
        {event.status !== "SCHEDULED" && !live ? <p className="text-xs text-muted">{t.status[event.status]}</p> : null}
      </div>
      {score ? <span className="shrink-0 font-display text-lg font-black tabular-nums text-white">{score}</span> : null}
      <div className="relative z-20 flex shrink-0 items-center gap-2">
        {event.status === "SCHEDULED" ? (
          <>
            <span className="hidden text-xs text-muted md:inline">
              <Countdown iso={event.startsAt} />
            </span>
            <ReminderButton eventId={event.id} size="sm" />
          </>
        ) : isOngoing(event.status) && event.hasStream ? (
          <span className="inline-flex h-8 items-center gap-1.5 rounded-[var(--radius-sm)] bg-live px-3 text-[13px] font-semibold text-white">
            <Play className="size-3.5 fill-current" />
            {t.common.watch}
          </span>
        ) : null}
      </div>
    </article>
  );
}

/** `basePath` (not a callback) so Server Components can render the grid. */
export function EventGrid({ events, basePath = "/events", className }: { events: EventCardDTO[]; basePath?: string; className?: string }) {
  return (
    <div className={cn("grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4", className)}>
      {events.map((e, i) => (
        <EventCard key={e.id} event={e} href={`${basePath}/${e.slug}`} priority={i < 2} />
      ))}
    </div>
  );
}
