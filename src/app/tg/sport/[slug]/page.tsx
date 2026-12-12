import { notFound } from "next/navigation";
import { ScheduleView, type ScheduleParams } from "@/components/event/schedule-view";
import { TgEventList } from "@/components/tg/tg-list";
import { SportIcon } from "@/components/sport-icon";
import { getI18n } from "@/server/i18n";
import { getCategory } from "@/server/services/categories";
import { liveEvents } from "@/server/services/events";

export const dynamic = "force-dynamic";

const UFC_COPY = {
  uz: "UFC va MMA turnirlari, jonli efirlar va yaqinlashayotgan janglar. Video faqat litsenziyalangan manba mavjud bo‘lganda ko‘rsatiladi.",
  tr: "UFC ve MMA etkinlikleri, canlı yayınlar ve yaklaşan karşılaşmalar. Video yalnızca lisanslı kaynak varsa gösterilir.",
  en: "UFC and MMA events, live coverage and upcoming cards. Video appears only when a licensed source is available.",
  ru: "События UFC и MMA, прямые эфиры и предстоящие турниры. Видео доступно только при наличии лицензированного источника.",
} as const;

export default async function TgSport({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<ScheduleParams> }) {
  const [{ slug }, sp] = await Promise.all([params, searchParams]);
  const { locale, timezone, t } = await getI18n();
  const sport = await getCategory(slug, locale);
  if (!sport) notFound();
  const live = await liveEvents(locale, sport.slug);
  return (
    <div className="space-y-6 pt-2">
      <div className="space-y-2">
        <h1 className="flex items-center gap-3 font-display text-2xl font-black text-white">
          <SportIcon icon={sport.icon} className="size-6" />
          {sport.name}
        </h1>
        {slug === "ufc" ? <p className="text-sm leading-6 text-fg/70">{UFC_COPY[locale]}</p> : null}
      </div>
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
