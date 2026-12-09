import Link from "next/link";
import { CalendarClock, Radio } from "lucide-react";
import { TgEventList } from "@/components/tg/tg-list";
import { EmptyState } from "@/components/ui/feedback";
import { SportIcon } from "@/components/sport-icon";
import { getI18n } from "@/server/i18n";
import { liveEvents, upcomingEvents } from "@/server/services/events";
import { listCategories } from "@/server/services/categories";

export const dynamic = "force-dynamic";

export default async function TgHome() {
  const { locale, t } = await getI18n();
  const [live, upcoming, sports] = await Promise.all([liveEvents(locale), upcomingEvents(locale, { limit: 10 }), listCategories(locale)]);
  return (
    <div className="space-y-7 pt-2">
      <div className="scrollbar-none -mx-4 flex gap-2 overflow-x-auto px-4">
        {sports.map((s) => (
          <Link key={s.slug} href={`/tg/sport/${s.slug}`} className="inline-flex h-9 shrink-0 items-center gap-2 rounded-full border border-line bg-ink-850 px-3.5 text-sm font-semibold text-fg/85">
            <SportIcon icon={s.icon} className="size-4" />
            {s.name}
            {s.liveCount ? <span className="size-1.5 rounded-full bg-live" /> : null}
          </Link>
        ))}
      </div>

      <section>
        <h2 className="mb-3 flex items-center gap-2 font-display text-lg font-bold text-white">
          <span className="size-2 animate-live-pulse rounded-full bg-live" />
          {t.home.liveNow}
        </h2>
        {live.length ? <TgEventList events={live.slice(0, 6)} /> : <EmptyState icon={<Radio className="size-5" />} title={t.home.liveNow} body={t.home.liveNowEmpty} className="py-8" />}
      </section>

      <section>
        <h2 className="mb-3 font-display text-lg font-bold text-white">{t.home.upcoming}</h2>
        {upcoming.length ? <TgEventList events={upcoming} /> : <EmptyState icon={<CalendarClock className="size-5" />} title={t.home.upcoming} body={t.home.upcomingEmpty} className="py-8" />}
      </section>
    </div>
  );
}
