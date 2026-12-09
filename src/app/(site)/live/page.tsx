import type { Metadata } from "next";
import { LiveBrowser } from "@/components/event/live-browser";
import { EventGrid } from "@/components/event/event-card";
import { SectionHeader } from "@/components/ui/feedback";
import { getI18n } from "@/server/i18n";
import { liveEvents, upcomingEvents } from "@/server/services/events";
import { listCategories } from "@/server/services/categories";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t.live.title, description: t.live.subtitle };
}

export default async function LivePage({ searchParams }: { searchParams: Promise<{ sport?: string }> }) {
  const { sport } = await searchParams;
  const { locale, t } = await getI18n();
  const [live, soon, sports] = await Promise.all([liveEvents(locale), upcomingEvents(locale, { limit: 4 }), listCategories(locale)]);

  return (
    <div className="container-page py-10 md:py-14">
      <header className="mb-8">
        <p className="eyebrow flex items-center gap-2 text-live">
          <span className="size-1.5 animate-live-pulse rounded-full bg-live" />
          {t.home.liveNow} · {live.length}
        </p>
        <h1 className="mt-3 font-display text-3xl font-black tracking-tight text-white md:text-5xl">{t.live.title}</h1>
        <p className="mt-2 text-muted">{t.live.subtitle}</p>
      </header>
      <LiveBrowser events={live} sports={sports} initialSport={sport} />
      {soon.length ? (
        <section className="mt-16" aria-labelledby="soon">
          <SectionHeader id="soon" title={t.live.alsoUpcoming} />
          <EventGrid events={soon} />
        </section>
      ) : null}
    </div>
  );
}
