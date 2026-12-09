import { ScheduleView, type ScheduleParams } from "@/components/event/schedule-view";
import { getI18n } from "@/server/i18n";

export const dynamic = "force-dynamic";

export default async function TgSchedule({ searchParams }: { searchParams: Promise<ScheduleParams> }) {
  const params = await searchParams;
  const { locale, timezone, t } = await getI18n();
  return (
    <div className="pt-2">
      <h1 className="mb-4 font-display text-2xl font-black text-white">{t.schedule.title}</h1>
      <ScheduleView params={params} locale={locale} timezone={timezone} t={t} basePath="/tg/events" />
    </div>
  );
}
