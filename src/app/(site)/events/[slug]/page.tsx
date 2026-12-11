import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronRight, Eye, MapPin, Medal, ShieldCheck, Timer } from "lucide-react";
import { EventStage } from "@/components/event/event-stage";
import { EventAvailability } from "@/components/event/availability";
import { OfficialWatch } from "@/components/event/official-watch";
import { EntityImage } from "@/components/entity-image";
import { EventGrid } from "@/components/event/event-card";
import { EventTime } from "@/components/event/time";
import { FavoriteButton, ShareButton } from "@/components/event/actions";
import { EventStatusBadge, HealthBadge } from "@/components/ui/badge";
import { isInPlay, isOngoing, showsScore } from "@/lib/status";
import { SectionHeader } from "@/components/ui/feedback";
import { SportIcon } from "@/components/sport-icon";
import { TgAutoRefresh } from "@/components/tg/tg-auto-refresh";
import { sportArtwork } from "@/lib/sport-assets";
import { getI18n } from "@/server/i18n";
import { getCurrentUser } from "@/server/auth/current-user";
import { hasPermission } from "@/server/auth/rbac";
import { getEventDetail, relatedEvents } from "@/server/services/events";
import { countLabel, formatDateTime, roundNumber } from "@/lib/format";
import type { ParticipantDTO } from "@/lib/types";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ slug: string }>; searchParams: Promise<{ preview?: string }> };

async function load({ params, searchParams }: Props) {
  const [{ slug }, sp, user] = await Promise.all([params, searchParams, getCurrentUser()]);
  const { locale, timezone, t } = await getI18n();
  const preview = sp.preview === "1" && Boolean(user && hasPermission(user.permissions, "streams:read"));
  const event = await getEventDetail(decodeURIComponent(slug), locale, { includeUnpublished: preview });
  return { event, preview, locale, timezone, t };
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const { event, locale, timezone } = await load(props);
  if (!event) return { title: "404" };
  const when = formatDateTime(event.startsAt, locale, timezone);
  const description = event.description?.slice(0, 160) ?? `${event.competition?.name ?? event.sport.name} · ${when}`;
  return {
    title: event.title,
    description,
    openGraph: { title: event.title, description, type: "video.other", images: [event.imageUrl ?? sportArtwork(event.sport.icon).banner] },
    alternates: { canonical: `/events/${event.slug}` },
  };
}

function ParticipantBlock({ p, align }: { p: ParticipantDTO; align: "start" | "end" }) {
  return (
    <div className={`flex min-w-0 flex-1 flex-col items-center gap-3 sm:flex-row ${align === "end" ? "sm:flex-row-reverse sm:text-right" : ""}`}>
      <EntityImage src={p.logoUrl} name={p.name} shortName={p.shortName} variant={p.athleteId ? "photo" : "crest"} className="size-14 border-line-strong md:size-16" textClassName="text-lg" />
      <div className="min-w-0 text-center sm:text-inherit">
        <p className="truncate font-display text-base font-bold text-white md:text-lg">{p.name}</p>
        {p.country ? <p className="text-xs text-muted">{p.country}</p> : null}
      </div>
    </div>
  );
}

export default async function EventPage(props: Props) {
  const { event, preview, locale, t } = await load(props);
  if (!event) notFound();
  const related = await relatedEvents(event, locale, 4);

  const home = event.participants.find((p) => p.side === "HOME");
  const away = event.participants.find((p) => p.side === "AWAY");
  const others = event.participants.filter((p) => p.side === "PARTICIPANT");
  const showScore = showsScore(event.status);

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "SportsEvent",
    name: event.title,
    startDate: event.startsAt,
    ...(event.endsAt ? { endDate: event.endsAt } : {}),
    eventStatus: { CANCELLED: "https://schema.org/EventCancelled", POSTPONED: "https://schema.org/EventPostponed" }[event.status as string] ?? "https://schema.org/EventScheduled",
    ...(event.venue ? { location: { "@type": "Place", name: event.venue } } : {}),
    ...(home && away ? { homeTeam: { "@type": "SportsTeam", name: home.name }, awayTeam: { "@type": "SportsTeam", name: away.name } } : {}),
  };

  return (
    <div className="container-page py-6 md:py-10">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />

      <nav aria-label="Breadcrumb" className="mb-5 flex flex-wrap items-center gap-1 text-xs font-semibold text-muted">
        <Link href={`/sport/${event.sport.slug}`} className="inline-flex items-center gap-1.5 hover:text-fg">
          <SportIcon icon={event.sport.icon} className="size-3.5" />
          {event.sport.name}
        </Link>
        {event.competition ? (
          <>
            <ChevronRight className="size-3.5" />
            <Link href={`/schedule?competition=${event.competition.slug}&range=week`} className="inline-flex items-center gap-1.5 hover:text-fg">
              {event.competition.logoUrl ? <EntityImage src={event.competition.logoUrl} name={event.competition.name} className="size-5 border-0 bg-white/90" textClassName="text-[7px] text-ink-900" /> : null}
              {event.competition.name}
            </Link>
          </>
        ) : null}
      </nav>

      {preview ? <div className="mb-4 rounded-[var(--radius-md)] border border-warning/40 bg-warning/10 px-4 py-2.5 text-sm text-warning">Preview mode — visible to staff only.</div> : null}

      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0 space-y-6">
          <EventStage event={event} preview={preview} />

          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <EventStatusBadge status={event.status} t={t} />
                {event.status === "LIVE" && event.statusDetail ? <span className="font-display text-sm font-bold tabular-nums text-live">{event.statusDetail}</span> : null}
                {isInPlay(event.status) ? (
                  <span className="inline-flex items-center gap-1 text-xs text-muted">
                    <Eye className="size-3.5" />
                    {countLabel(event.viewCount, locale, t.common.views)}
                  </span>
                ) : null}
              </div>
              <h1 className="mt-3 font-display text-2xl font-black leading-tight tracking-tight text-white md:text-4xl">{event.title}</h1>
              <p className="mt-2 text-sm text-muted">
                <EventTime iso={event.startsAt} />
              </p>
            </div>
            <div className="flex shrink-0 gap-2">
              <FavoriteButton eventId={event.id} />
              <ShareButton title={event.title} path={`/events/${event.slug}`} />
            </div>
          </div>

          {home && away ? (
            <section aria-label={t.event.competitors} className="surface flex items-center gap-4 p-5 md:p-6">
              <ParticipantBlock p={home} align="start" />
              <div className="shrink-0 text-center">
                {showScore && home.score != null && away.score != null ? (
                  <p className="font-display text-3xl font-black tabular-nums text-white md:text-4xl">
                    {home.score}
                    <span className="mx-2 text-subtle">:</span>
                    {away.score}
                  </p>
                ) : (
                  <p className="font-display text-sm font-bold uppercase text-subtle">{t.common.vs}</p>
                )}
              </div>
              <ParticipantBlock p={away} align="end" />
            </section>
          ) : others.length ? (
            <section aria-label={t.event.competitors} className="surface p-5">
              <p className="eyebrow mb-3">{t.event.competitors}</p>
              <ul className="grid gap-2 sm:grid-cols-2">
                {others.map((p, i) => (
                  <li key={i} className="flex items-center justify-between rounded-[var(--radius-md)] bg-white/[0.03] px-3 py-2 text-sm">
                    <span className="truncate">{p.name}</span>
                    {p.score ? <span className="font-display font-bold tabular-nums text-white">{p.score}</span> : null}
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          {event.description ? (
            <section aria-labelledby="about">
              <h2 id="about" className="mb-2 font-display text-lg font-bold text-white">
                {t.event.about}
              </h2>
              <p className="whitespace-pre-line leading-relaxed text-fg/80">{event.description}</p>
            </section>
          ) : null}
        </div>

        <aside className="space-y-4">
          <div className="surface p-5">
            <dl className="space-y-3 text-sm">
              <div className="flex items-start gap-3">
                <Timer className="mt-0.5 size-4 shrink-0 text-muted" />
                <div>
                  <dt className="text-xs text-muted">{t.common.localTime}</dt>
                  <dd className="font-semibold text-white">
                    <EventTime iso={event.startsAt} />
                  </dd>
                </div>
              </div>
              {event.venue ? (
                <div className="flex items-start gap-3">
                  <MapPin className="mt-0.5 size-4 shrink-0 text-muted" />
                  <div>
                    <dt className="text-xs text-muted">{t.event.venue}</dt>
                    <dd className="font-semibold text-white">{event.venue}</dd>
                  </div>
                </div>
              ) : null}
              {event.round ? (
                <div className="flex items-start gap-3">
                  <Medal className="mt-0.5 size-4 shrink-0 text-muted" />
                  <div>
                    <dt className="text-xs text-muted">{t.event.round}</dt>
                    <dd className="font-semibold text-white">{roundNumber(event.round)}</dd>
                  </div>
                </div>
              ) : null}
            </dl>
          </div>

          <div className="surface p-5">
            <EventAvailability event={event} t={t} className="mb-5 border-b border-line pb-5" />
            {event.officialWatch.length ? <OfficialWatch links={event.officialWatch} className="mb-5 max-w-none border-b border-line pb-5 [&>div]:justify-start" /> : null}
            <p className="eyebrow mb-3">{t.event.sources}</p>
            {event.sources.length ? (
              <ul className="space-y-2">
                {event.sources.map((s, i) => (
                  <li key={s.id} className="flex items-center justify-between gap-3 rounded-[var(--radius-md)] bg-white/[0.03] px-3 py-2.5">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-white">{s.label}</p>
                      <p className="truncate text-xs text-muted">
                        {i === 0 ? t.player.primary : t.player.backup} · {s.providerName}
                      </p>
                    </div>
                    <HealthBadge health={s.health} label={t.player.health[s.health]} />
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted">{t.event.noStream}</p>
            )}
            <p className="mt-4 flex items-start gap-2 text-xs leading-relaxed text-subtle">
              <ShieldCheck className="mt-0.5 size-3.5 shrink-0" />
              {t.footer.licensed}
            </p>
            {event.dataAttribution ? (
              <p className="mt-2 text-xs text-subtle">
                {t.common.dataSource}: {event.dataAttribution}
              </p>
            ) : null}
          </div>
        </aside>
        {isOngoing(event.status) ? <TgAutoRefresh seconds={60} /> : null}
      </div>

      {related.length ? (
        <section className="mt-16" aria-labelledby="related">
          <SectionHeader id="related" title={t.event.related} />
          <EventGrid events={related} />
        </section>
      ) : null}
    </div>
  );
}
