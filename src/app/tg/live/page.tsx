import { Radio } from "lucide-react";
import { TgEventList } from "@/components/tg/tg-list";
import { TgAutoRefresh } from "@/components/tg/tg-auto-refresh";
import { EmptyState } from "@/components/ui/feedback";
import { getI18n } from "@/server/i18n";
import { liveEvents } from "@/server/services/events";

export const dynamic = "force-dynamic";

export default async function TgLive() {
  const { locale, t } = await getI18n();
  const live = await liveEvents(locale);
  return (
    <div className="pt-2">
      <TgAutoRefresh seconds={30} />
      <h1 className="mb-4 font-display text-2xl font-black text-white">{t.live.title}</h1>
      {live.length ? <TgEventList events={live} /> : <EmptyState icon={<Radio className="size-5" />} title={t.common.noResults} body={t.home.liveNowEmpty} />}
    </div>
  );
}
