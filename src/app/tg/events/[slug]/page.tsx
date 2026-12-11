import { notFound } from "next/navigation";
import { MapPin } from "lucide-react";
import { EventStage } from "@/components/event/event-stage";
import { EventAvailability } from "@/components/event/availability";
import { OfficialWatch } from "@/components/event/official-watch";
import { EventTime } from "@/components/event/time";
import { FavoriteButton, ShareButton } from "@/components/event/actions";
import { EventStatusBadge, HealthBadge } from "@/components/ui/badge";
import { TgEventList } from "@/components/tg/tg-list";
import { Competitors } from "@/components/event/event-card";
import { getI18n } from "@/server/i18n";
import { getEventDetail, relatedEvents } from "@/server/services/events";

export const dynamic = "force-dynamic";

export default async function TgEvent({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { locale, t } = await getI18n();
  const event = await getEventDetail(decodeURIComponent(slug), locale);
  if (!event) notFound();
  const related = await relatedEvents(event, locale, 4);
  return (
    <div className="space-y-5 pt-1">
      <EventStage event={event} />
      <div className="space-y-4">
        <div className="flex items-center gap-2">
          <EventStatusBadge status={event.status} t={t} />
          {event.status === "LIVE" && event.statusDetail ? <span className="font-display text-sm font-bold tabular-nums text-live">{event.statusDetail}</span> : null}
          <span className="truncate text-xs font-semibold uppercase tracking-wider text-muted">{event.competition?.name ?? event.sport.name}</span>
        </div>
        <h1 className="font-display text-2xl font-black leading-tight text-white">{event.title}</h1>
        <Competitors event={event} className="text-base" />
        <p className="text-sm text-muted">
          <EventTime iso={event.startsAt} />
          {event.venue ? (
            <span className="ml-3 inline-flex items-center gap-1">
              <MapPin className="size-3.5" />
              {event.venue}
            </span>
          ) : null}
        </p>
        <div className="flex gap-2">
          <FavoriteButton eventId={event.id} />
          <ShareButton title={event.title} path={`/events/${event.slug}`} />
        </div>
        <div className="surface p-4">
          <EventAvailability event={event} t={t} attribution={event.dataAttribution} />
          {event.officialWatch.length ? <OfficialWatch links={event.officialWatch} className="mt-4 max-w-none border-t border-line pt-4 [&>div]:justify-start" /> : null}
        </div>
        {event.sources.length ? (
          <div className="surface p-4">
            <p className="eyebrow mb-2">{t.event.sources}</p>
            <ul className="space-y-1.5">
              {event.sources.map((s) => (
                <li key={s.id} className="flex items-center justify-between gap-2 text-sm">
                  <span className="truncate">
                    {s.label} <span className="text-muted">· {s.providerName}</span>
                  </span>
                  <HealthBadge health={s.health} label={t.player.health[s.health]} />
                </li>
              ))}
            </ul>
          </div>
        ) : null}
        {event.description ? <p className="whitespace-pre-line text-sm leading-relaxed text-fg/80">{event.description}</p> : null}
        {related.length ? (
          <section className="pt-2">
            <h2 className="mb-3 font-display text-base font-bold text-white">{t.event.related}</h2>
            <TgEventList events={related} />
          </section>
        ) : null}
      </div>
    </div>
  );
}
