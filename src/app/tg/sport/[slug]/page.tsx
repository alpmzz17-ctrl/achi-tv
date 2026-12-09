import { notFound } from "next/navigation";
import { ScheduleView, type ScheduleParams } from "@/components/event/schedule-view";
import { TgEventList } from "@/components/tg/tg-list";
import { SportIcon } from "@/components/sport-icon";
import { getI18n } from "@/server/i18n";
import { getCategory } from "@/server/services/categories";
import { liveEvents } from "@/server/services/events";

export const dynamic = "force-dynamic";

export default async function TgSport({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<ScheduleParams> }) {
  const [{ slug }, sp] = await Promise.all([params, searchParams]);
  const { locale, timezone, t } = await getI18n();
  const sport = await getCategory(slug, locale);
  if (!sport) notFound();
  const live = await liveEvents(locale, sport.slug);
  return (
    <div className="space-y-6 pt-2">
      <h1 className="flex items-center gap-3 font-display text-2xl font-black text-white">
        <SportIcon icon={sport.icon} className="size-6" />
        {sport.name}
      </h1>
      {live.length ? (
        <section>
          <h2 className="mb-3 font-display text-base font-bold text-live">{t.home.liveNow}</h2>
          <TgEventList events={live} />
        </section>
      ) : null}
      <ScheduleView params={sp} locale={locale} timezone={timezone} t={t} fixedSport={sport.slug} basePath="/tg/events" />
    </div>
  );
}
