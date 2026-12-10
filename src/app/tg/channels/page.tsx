import { ChannelDirectory } from "@/components/channel/channel-views";
import { TgAutoRefresh } from "@/components/tg/tg-auto-refresh";
import { getI18n } from "@/server/i18n";
import { listPublicChannels } from "@/server/services/channels";

export const dynamic = "force-dynamic";

export default async function TgChannels({ searchParams }: { searchParams: Promise<{ sport?: string }> }) {
  const { sport } = await searchParams;
  const { locale, t } = await getI18n();
  const channels = await listPublicChannels(locale);
  const sports = [...new Map(channels.map((c) => [c.sport.slug, { slug: c.sport.slug, name: c.sport.name }])).values()];
  return (
    <div className="pt-2">
      <TgAutoRefresh seconds={60} />
      <h1 className="mb-4 font-display text-2xl font-black text-white">{t.channels.title}</h1>
      <ChannelDirectory channels={channels} sports={sports} active={sport} base="/tg/channels" t={t.channels} compact />
    </div>
  );
}
