import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ChannelFacts, ChannelStage } from "@/components/channel/channel-views";
import { getI18n } from "@/server/i18n";
import { getPublicChannel } from "@/server/services/channels";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const { locale, t } = await getI18n();
  const c = await getPublicChannel(decodeURIComponent(slug), locale);
  return { title: c ? `${c.name} · ${t.channels.title}` : t.channels.title, description: c?.description ?? t.channels.subtitle };
}

export default async function ChannelPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { locale, t } = await getI18n();
  const channel = await getPublicChannel(decodeURIComponent(slug), locale);
  if (!channel) notFound();
  return (
    <div className="container-page grid gap-8 py-8 md:py-12 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
      <ChannelStage channel={channel} sources={channel.sources} t={t.channels} />
      <ChannelFacts channel={channel} t={t.channels} base="/channels" />
    </div>
  );
}
