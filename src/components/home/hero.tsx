"use client";

import Link from "next/link";
import { motion } from "motion/react";
import { CalendarDays, Info, Play, Radio } from "lucide-react";
import { useI18n } from "@/components/providers";
import { EventStatusBadge } from "@/components/ui/badge";
import { buttonClass } from "@/components/ui/button";
import { SportIcon } from "@/components/sport-icon";
import { EventArtwork } from "@/components/event/artwork";
import { HERO_ART } from "@/lib/sport-assets";
import { Countdown, EventTime } from "@/components/event/time";
import { FavoriteButton, ReminderButton } from "@/components/event/actions";
import type { EventCardDTO, ParticipantDTO } from "@/lib/types";
import { EntityImage } from "@/components/entity-image";
import { isInPlay, showsScore } from "@/lib/status";

function Side({ p, score, align }: { p: ParticipantDTO; score: string | null; align: "left" | "right" }) {
  const name = p.name;
  return (
    <div className={`flex min-w-0 flex-1 items-center gap-3 ${align === "right" ? "flex-row-reverse text-right" : ""}`}>
      <EntityImage src={p.logoUrl} name={p.name} shortName={p.shortName} variant={p.athleteId ? "photo" : "crest"} className="size-14 border-line-strong md:size-16" textClassName="text-lg" />
      <div className="min-w-0">
        <p className="truncate font-display text-lg font-bold text-white md:text-xl">{name}</p>
        {score != null ? <p className="font-display text-3xl font-black tabular-nums text-white">{score}</p> : null}
      </div>
    </div>
  );
}

export function HomeHero({ event }: { event: EventCardDTO | null }) {
  const { t } = useI18n();

  if (!event) {
    return (
      <section className="relative isolate overflow-hidden border-b border-line">
        <picture className="absolute inset-0 -z-10">
          <source media="(min-width: 768px)" srcSet={HERO_ART.wide} />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={HERO_ART.mobile} alt="" fetchPriority="high" className="size-full object-cover" />
        </picture>
        <div className="absolute inset-0 -z-10 bg-gradient-to-r from-ink-950 via-ink-950/80 to-ink-950/25" />
        <div className="absolute inset-0 -z-10 bg-gradient-to-t from-ink-950 via-transparent to-ink-950/50" />
        <div className="container-page relative py-20 md:py-28">
          <p className="eyebrow text-accent-300">ACHİ TV</p>
          <h1 className="mt-4 max-w-3xl font-display text-4xl font-black leading-[1.05] tracking-tight text-white md:text-6xl">{t.meta.tagline}</h1>
          <p className="mt-5 max-w-xl text-base text-muted md:text-lg">{t.home.emptyBody}</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/schedule" className={buttonClass("primary", "lg")}>
              <CalendarDays className="size-4" />
              {t.nav.schedule}
            </Link>
            <Link href="/live" className={buttonClass("outline", "lg")}>
              <Radio className="size-4" />
              {t.nav.live}
            </Link>
          </div>
        </div>
      </section>
    );
  }

  const live = isInPlay(event.status);
  const home = event.participants.find((p) => p.side === "HOME");
  const away = event.participants.find((p) => p.side === "AWAY");
  const showScore = showsScore(event.status);

  return (
    <section className="relative isolate overflow-hidden border-b border-line">
      <div className="absolute inset-0 -z-10">
        <EventArtwork event={event} size="hero" priority className="absolute inset-0" />
        <div className="absolute inset-0 bg-gradient-to-r from-ink-950/95 via-ink-950/60 to-ink-950/5" />
        <div className="absolute inset-0 bg-gradient-to-t from-ink-950 via-transparent to-ink-950/30" />
      </div>
      <div className="container-page grid min-h-[460px] items-end gap-10 py-12 md:min-h-[540px] md:py-16 lg:grid-cols-[1.15fr_0.85fr] lg:items-center">
        <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.45, ease: [0.2, 0.8, 0.2, 1] }}>
          <div className="flex flex-wrap items-center gap-3">
            {live ? <EventStatusBadge status={event.status} t={t} /> : <span className="eyebrow text-accent-300">{t.home.heroUpcoming}</span>}
            <span className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-fg/70">
              <SportIcon icon={event.sport.icon} className="size-3.5" />
              {event.competition?.name ?? event.sport.name}
            </span>
          </div>
          <h1 className="mt-4 max-w-3xl font-display text-4xl font-black leading-[1.04] tracking-tight text-white md:text-6xl">{event.title}</h1>
          {/* score on phones/tablets (the competitors panel on the right is desktop-only) */}
          {home && away && showScore && home.score != null && away.score != null ? (
            <p className="mt-3 flex items-baseline gap-3 font-display text-3xl font-black tabular-nums text-white lg:hidden">
              {home.score} : {away.score}
              {live && event.statusDetail ? <span className="text-base font-bold text-live">{event.statusDetail}</span> : null}
            </p>
          ) : null}
          <p className="mt-4 text-sm text-fg/75 md:text-base">
            <EventTime iso={event.startsAt} />
          </p>
          {!live && event.status === "SCHEDULED" ? <Countdown iso={event.startsAt} variant="blocks" className="mt-6" /> : null}
          <div className="mt-8 flex flex-wrap items-center gap-3">
            {/* "Watch" only when a licensed, enabled stream source is attached (hasStream) */}
            {live && event.hasStream ? (
              <Link href={`/events/${event.slug}`} className={buttonClass("live", "lg")}>
                <Play className="size-4 fill-current" />
                {t.common.watchNow}
              </Link>
            ) : live ? null : (
              <ReminderButton eventId={event.id} />
            )}
            <Link href={`/events/${event.slug}`} className={buttonClass("outline", "lg")}>
              <Info className="size-4" />
              {t.common.details}
            </Link>
            <FavoriteButton eventId={event.id} />
          </div>
        </motion.div>

        {home && away ? (
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, delay: 0.08, ease: [0.2, 0.8, 0.2, 1] }}
            className="hidden rounded-[var(--radius-xl)] border border-line bg-ink-900/70 p-6 backdrop-blur-md lg:block"
          >
            <p className="eyebrow">{t.event.competitors}</p>
            <div className="mt-5 flex items-center gap-4">
              <Side p={home} score={showScore ? home.score : null} align="left" />
              <span className="font-display text-sm font-bold uppercase text-subtle">{t.common.vs}</span>
              <Side p={away} score={showScore ? away.score : null} align="right" />
            </div>
          </motion.div>
        ) : null}
      </div>
    </section>
  );
}
