"use client";

import Link from "next/link";
import { Play } from "lucide-react";
import { useI18n } from "@/components/providers";
import { EventArtwork } from "@/components/event/artwork";
import { Countdown, EventTime } from "@/components/event/time";
import { ReminderButton } from "@/components/event/actions";
import type { EventCardDTO } from "@/lib/types";

/** Compact, thumb-friendly event list for the Mini App. */
export function TgEventList({ events }: { events: EventCardDTO[] }) {
  const { t } = useI18n();
  return (
    <ul className="space-y-2.5">
      {events.map((e) => {
        const live = e.status === "LIVE";
        return (
          <li key={e.id} className="relative flex items-center gap-3 rounded-[var(--radius-lg)] border border-line bg-ink-850 p-2.5">
            <Link href={`/tg/events/${e.slug}`} className="absolute inset-0 z-10" aria-label={e.title} />
            <div className="relative aspect-video w-28 shrink-0 overflow-hidden rounded-[var(--radius-md)]">
              <EventArtwork event={e} size="thumb" className="absolute inset-0" />
              {live ? <span className="absolute bottom-1 left-1 rounded bg-live px-1 text-[9px] font-bold uppercase text-white">{t.player.live}</span> : null}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-[10px] font-semibold uppercase tracking-wider text-muted">{e.competition?.name ?? e.sport.name}</p>
              <p className="line-clamp-2 text-sm font-bold leading-snug text-white">{e.title}</p>
              <p className="mt-0.5 text-xs text-muted">
                {live ? t.status.LIVE : <EventTime iso={e.startsAt} />}
                {e.status === "SCHEDULED" ? (
                  <>
                    {" · "}
                    <Countdown iso={e.startsAt} />
                  </>
                ) : null}
              </p>
            </div>
            <div className="relative z-20 shrink-0">
              {live ? (
                <Link href={`/tg/events/${e.slug}`} className="flex size-9 items-center justify-center rounded-full bg-live text-white" aria-label={t.common.watch}>
                  <Play className="ml-0.5 size-4 fill-current" />
                </Link>
              ) : e.status === "SCHEDULED" ? (
                <ReminderButton eventId={e.id} iconOnly />
              ) : null}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
