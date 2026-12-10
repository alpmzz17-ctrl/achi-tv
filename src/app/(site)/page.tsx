import Link from "next/link";
import { ArrowRight, CalendarClock, Radio } from "lucide-react";
import { HomeHero } from "@/components/home/hero";
import { BannerStrip, SportRail } from "@/components/home/sections";
import { EventGrid } from "@/components/event/event-card";
import { EmptyState, SectionHeader } from "@/components/ui/feedback";
import { getI18n } from "@/server/i18n";
import { featuredEvents, heroEvent, liveEvents, upcomingEvents } from "@/server/services/events";
import { listCategories } from "@/server/services/categories";
import { activeBanners } from "@/server/services/content";
import { pickLocalized } from "@/lib/i18n/config";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const { locale, t } = await getI18n();
  const [hero, live, upcoming, featured, sports, top, middle] = await Promise.all([
    heroEvent(locale),
    liveEvents(locale),
    upcomingEvents(locale, { limit: 12 }),
    featuredEvents(locale, 4),
    listCategories(locale),
    activeBanners("HOME_TOP"),
    activeBanners("HOME_MIDDLE"),
  ]);
  const localize = (bs: typeof top) => bs.map((b) => ({ ...b, title: pickLocalized(b.title, locale), subtitle: pickLocalized(b.subtitle, locale), ctaLabel: pickLocalized(b.ctaLabel, locale) }));
  const featuredOnly = featured.filter((f) => f.id !== hero?.id);
  const nothingPublished = !live.length && !upcoming.length;

  const viewAll = (href: string) => (
    <Link href={href} className="inline-flex items-center gap-1 text-sm font-semibold text-accent-300 hover:text-accent-400">
      {t.common.viewAll}
      <ArrowRight className="size-4" />
    </Link>
  );

  return (
    <>
      <HomeHero event={hero} />

      <div className="container-page space-y-16 py-12 md:py-16">
        <BannerStrip banners={localize(top)} />

        <section aria-labelledby="live-now">
          <SectionHeader
            id="live-now"
            eyebrow={
              <span className="flex items-center gap-2 text-live">
                <span className="size-1.5 animate-live-pulse rounded-full bg-live" />
                {t.home.liveNow}
              </span>
            }
            title={t.live.title}
            action={live.length ? viewAll("/live") : undefined}
          />
          {live.length ? (
            <EventGrid events={live.slice(0, 8)} />
          ) : (
            <EmptyState icon={<Radio className="size-6" />} title={t.home.liveNow} body={t.home.liveNowEmpty} action={viewAll("/schedule")} />
          )}
        </section>

        {sports.length ? (
          <section aria-labelledby="sports">
            <SectionHeader id="sports" title={t.home.categories} />
            <SportRail sports={sports} t={t} locale={locale} />
          </section>
        ) : null}

        {featuredOnly.length ? (
          <section aria-labelledby="featured">
            <SectionHeader id="featured" eyebrow={t.home.featured} title={t.home.featured} />
            <EventGrid events={featuredOnly} />
          </section>
        ) : null}

        <BannerStrip banners={localize(middle)} />

        <section aria-labelledby="upcoming">
          <SectionHeader id="upcoming" title={t.home.upcoming} action={upcoming.length ? viewAll("/schedule") : undefined} />
          {upcoming.length ? (
            <EventGrid events={upcoming} />
          ) : (
            <EmptyState
              icon={<CalendarClock className="size-6" />}
              title={nothingPublished ? t.home.emptyTitle : t.home.upcoming}
              body={nothingPublished ? t.home.emptyBody : t.home.upcomingEmpty}
            />
          )}
        </section>
      </div>
    </>
  );
}
