import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Markdown } from "@/components/markdown";
import { getI18n } from "@/server/i18n";
import { getPage } from "@/server/services/content";
import { formatDate } from "@/lib/format";

export const dynamic = "force-dynamic";

const SLUG = /^[a-z0-9-]{2,60}$/;

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  if (!SLUG.test(slug)) return {};
  const { locale } = await getI18n();
  const page = await getPage(slug, locale);
  return page ? { title: page.title } : {};
}

export default async function ContentPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  if (!SLUG.test(slug)) notFound();
  const { locale, timezone, t } = await getI18n();
  const page = await getPage(slug, locale);
  if (!page) notFound();
  const legal = ["terms", "privacy", "copyright"];
  return (
    <div className="container-page grid gap-10 py-10 md:py-16 lg:grid-cols-[220px_minmax(0,1fr)]">
      <aside className="hidden lg:block">
        <nav className="sticky top-24 space-y-1 text-sm" aria-label="Legal">
          {[
            ["about", t.footer.about],
            ["contact", t.footer.contact],
            ["providers", t.footer.providers],
            ["terms", t.footer.terms],
            ["privacy", t.footer.privacy],
            ["copyright", t.footer.copyright],
          ].map(([s, label]) => (
            <Link key={s} href={`/pages/${s}`} aria-current={s === slug ? "page" : undefined} className={`block rounded-[var(--radius-sm)] px-3 py-2 ${s === slug ? "bg-white/5 font-semibold text-white" : "text-muted hover:text-fg"}`}>
              {label}
            </Link>
          ))}
          <Link href="/takedown" className="block rounded-[var(--radius-sm)] px-3 py-2 text-muted hover:text-fg">
            {t.footer.takedown}
          </Link>
        </nav>
      </aside>
      <article className="max-w-3xl">
        <h1 className="font-display text-3xl font-black tracking-tight text-white md:text-4xl">{page.title}</h1>
        <p className="mt-2 text-xs text-muted">
          {t.common.lastUpdated}: {formatDate(page.updatedAt, locale, timezone, { day: "numeric", month: "long", year: "numeric" })}
        </p>
        <Markdown source={page.body} className="prose-legal mt-8" />
        {legal.includes(slug) ? (
          <p className="mt-10 rounded-[var(--radius-md)] border border-line bg-ink-850 p-4 text-sm text-muted">
            {t.takedown.intro}{" "}
            <Link href="/takedown" className="font-semibold text-accent-300 hover:text-accent-400">
              {t.footer.takedown}
            </Link>
          </p>
        ) : null}
      </article>
    </div>
  );
}
