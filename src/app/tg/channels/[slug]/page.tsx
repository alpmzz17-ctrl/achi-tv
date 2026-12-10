import { notFound } from "next/navigation";
import { ChannelFacts, ChannelStage } from "@/components/channel/channel-views";
import { getI18n } from "@/server/i18n";
import { getPublicChannel } from "@/server/services/channels";

export const dynamic = "force-dynamic";

export default async function TgChannel({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { locale, t } = await getI18n();
  const channel = await getPublicChannel(decodeURIComponent(slug), locale);
  if (!channel) notFound();
  return (
    <div className="space-y-5 pt-1">
      <ChannelStage channel={channel} sources={channel.sources} t={t.channels} />
      <ChannelFacts channel={channel} t={t.channels} base="/tg/channels" />
    </div>
  );
}
