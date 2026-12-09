import type { Metadata } from "next";
import { TakedownForm } from "@/components/takedown-form";
import { getI18n } from "@/server/i18n";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t.takedown.title };
}

export default async function TakedownPage() {
  const { t } = await getI18n();
  return (
    <div className="container-page max-w-3xl py-10 md:py-16">
      <h1 className="font-display text-3xl font-black tracking-tight text-white md:text-4xl">{t.takedown.title}</h1>
      <p className="mb-8 mt-3 leading-relaxed text-muted">{t.takedown.intro}</p>
      <TakedownForm />
    </div>
  );
}
