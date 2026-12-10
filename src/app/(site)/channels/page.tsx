import type { Metadata } from "next";
import { ChannelDirectory } from "@/components/channel/channel-views";
import { getI18n } from "@/server/i18n";
import { listPublicChannels } from "@/server/services/channels";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t.channels.title, description: t.channels.subtitle };
}

export default async function ChannelsPage({ searchParams }: { searchParams: Promise<{ sport?: string }> }) {
  const { sport } = await searchParams;
  const { locale, t } = await getI18n();
  const channels = await listPublicChannels(locale);
  const sports = [...new Map(channels.map((c) => [c.sport.slug, { slug: c.sport.slug, name: c.sport.name }])).values()];
  const live = channels.filter((c) => c.status === "LIVE").length;
  return (
    <div className="container-page py-10 md:py-14">
      <header className="mb-8">
        <p className="eyebrow flex items-center gap-2 text-live">
          <span className="size-1.5 animate-live-pulse rounded-full bg-live" />
          {t.channels.live} · {live}
        </p>
        <h1 className="mt-3 font-display text-3xl font-black tracking-tight text-white md:text-5xl">{t.channels.title}</h1>
        <p className="mt-2 text-muted">{t.channels.subtitle}</p>
      </header>
      <ChannelDirectory channels={channels} sports={sports} active={sport} base="/channels" t={t.channels} />
    </div>
  );
}
