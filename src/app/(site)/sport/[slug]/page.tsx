import type { Metadata } from "next";
import Image from "next/image";
import { sportArtwork } from "@/lib/sport-assets";
import { notFound } from "next/navigation";
import { EventGrid } from "@/components/event/event-card";
import { ScheduleView, type ScheduleParams } from "@/components/event/schedule-view";
import { SportIcon } from "@/components/sport-icon";
import { SectionHeader } from "@/components/ui/feedback";
import { getI18n } from "@/server/i18n";
import { pluralForm } from "@/lib/format";
import { getCategory } from "@/server/services/categories";
import { liveEvents } from "@/server/services/events";

export const dynamic = "force-dynamic";

const UFC_COPY = {
  uz: "UFC va MMA turnirlari: jonli efirlar, yaqinlashayotgan janglar va natijalar. Video faqat litsenziyalangan manba mavjud bo‘lganda ko‘rsatiladi.",
  tr: "UFC ve MMA etkinlikleri: canlı yayınlar, yaklaşan karşılaşmalar ve sonuçlar. Video yalnızca lisanslı kaynak mevcut olduğunda gösterilir.",
  en: "UFC and MMA events: live coverage, upcoming cards and results. Video is shown only when a licensed source is available.",
  ru: "События UFC и MMA: прямые эфиры, предстоящие турниры и результаты. Видео доступно только при наличии лицензированного источника.",
} as const;

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const { locale } = await getI18n();
  const sport = await getCategory(slug, locale);
  if (!sport) return {};
  return {
    title: sport.name,
    ...(slug === "ufc" ? { description: UFC_COPY[locale] } : {}),
  };
}

export default async function SportPage({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<ScheduleParams> }) {
  const [{ slug }, sp] = await Promise.all([params, searchParams]);
  const { locale, timezone, t } = await getI18n();
  const sport = await getCategory(slug, locale);
  if (!sport) notFound();
  const live = await liveEvents(locale, sport.slug);

  return (
    <>
      <section className="relative isolate overflow-hidden border-b border-line">
        <Image src={sport.imageUrl ?? sportArtwork(sport.icon).banner} alt="" fill priority sizes="100vw" className="-z-10 object-cover" />
        <div className="absolute inset-0 -z-10 bg-gradient-to-r from-ink-950 via-ink-950/80 to-ink-950/30" />
        <div className="absolute inset-0 -z-10 bg-gradient-to-t from-ink-950 via-transparent to-transparent" />
        <div className="container-page relative flex items-center gap-5 py-16 md:py-24">
          <span className="flex size-16 items-center justify-center rounded-[var(--radius-lg)] border border-white/15 bg-ink-950/60 backdrop-blur" style={{ color: sport.accent ?? undefined }}>
            <SportIcon icon={sport.icon} className="size-8" />
          </span>
          <div>
            <h1 className="font-display text-3xl font-black tracking-tight text-white md:text-5xl">{sport.name}</h1>
            <p className="mt-2 flex gap-4 text-sm text-fg/75">
              {sport.liveCount ? <span className="font-semibold text-live">{sport.liveCount} {pluralForm(sport.liveCount, locale, t.common.liveCount)}</span> : null}
              <span>{sport.upcomingCount ?? 0} {pluralForm(sport.upcomingCount ?? 0, locale, t.common.upcomingCount)}</span>
            </p>
            {slug === "ufc" ? <p className="mt-3 max-w-2xl text-sm leading-6 text-white/75 md:text-base">{UFC_COPY[locale]}</p> : null}
          </div>
        </div>
      </section>
      <div className="container-page space-y-14 py-10 md:py-14">
        {live.length ? (
          <section aria-labelledby="sport-live">
            <SectionHeader id="sport-live" eyebrow={<span className="text-live">{t.home.liveNow}</span>} title={t.live.title} />
            <EventGrid events={live} />
          </section>
        ) : null}
        <section aria-labelledby="sport-schedule">
          <SectionHeader id="sport-schedule" title={t.schedule.title} />
          <ScheduleView params={sp} locale={locale} timezone={timezone} t={t} fixedSport={sport.slug} />
        </section>
      </div>
    </>
  );
}
