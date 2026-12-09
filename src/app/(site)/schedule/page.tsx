import type { Metadata } from "next";
import { ScheduleView, type ScheduleParams } from "@/components/event/schedule-view";
import { getI18n } from "@/server/i18n";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t.schedule.title, description: t.schedule.subtitle };
}

export default async function SchedulePage({ searchParams }: { searchParams: Promise<ScheduleParams> }) {
  const params = await searchParams;
  const { locale, timezone, t } = await getI18n();
  return (
    <div className="container-page py-10 md:py-14">
      <header className="mb-8">
        <h1 className="font-display text-3xl font-black tracking-tight text-white md:text-5xl">{t.schedule.title}</h1>
        <p className="mt-2 text-muted">{t.schedule.subtitle}</p>
      </header>
      <ScheduleView params={params} locale={locale} timezone={timezone} t={t} />
    </div>
  );
}
