import type { Metadata } from "next";
import Link from "next/link";
import { SearchX } from "lucide-react";
import { SearchBox } from "@/components/search/search-box";
import { EventGrid } from "@/components/event/event-card";
import { FollowButton } from "@/components/event/follow-button";
import { EmptyState, SectionHeader } from "@/components/ui/feedback";
import { SportIcon } from "@/components/sport-icon";
import { getI18n } from "@/server/i18n";
import { getCurrentUser } from "@/server/auth/current-user";
import { globalSearch } from "@/server/services/search";
import { listFavorites } from "@/server/services/favorites";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t.search.title, robots: { index: false } };
}

function Avatar({ url, name }: { url: string | null; name: string }) {
  return url ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={url} alt="" className="size-10 rounded-full bg-ink-800 object-contain p-1" />
  ) : (
    <span className="flex size-10 items-center justify-center rounded-full bg-ink-800 font-display text-sm font-bold text-white/80">{name.slice(0, 2).toUpperCase()}</span>
  );
}

export default async function SearchPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const q = ((await searchParams).q ?? "").slice(0, 100);
  const [{ locale, t }, user] = await Promise.all([getI18n(), getCurrentUser()]);
  const term = q.trim();
  const [results, favorites] = await Promise.all([term.length >= 2 ? globalSearch(term, locale, 12) : null, user ? listFavorites(user.id, locale) : []]);
  const followed = new Set(favorites.map((f) => `${f.targetType}:${f.targetId}`));
  const total = results ? results.events.length + results.teams.length + results.athletes.length + results.competitions.length + results.sports.length : 0;

  return (
    <div className="container-page py-10 md:py-14">
      <h1 className="mb-6 font-display text-3xl font-black tracking-tight text-white md:text-4xl">{t.search.title}</h1>
      <SearchBox initial={q} />

      {!results ? (
        <p className="mt-6 text-sm text-muted">{t.search.hint}</p>
      ) : total === 0 ? (
        <EmptyState className="mt-10" icon={<SearchX className="size-6" />} title={t.common.noResults} body={`“${term}”`} />
      ) : (
        <div className="mt-10 space-y-12">
          {results.sports.length ? (
            <section>
              <SectionHeader title={t.search.sports} />
              <div className="flex flex-wrap gap-2">
                {results.sports.map((s) => (
                  <Link key={s.id} href={`/sport/${s.slug}`} className="inline-flex items-center gap-2 rounded-full border border-line px-4 py-2 text-sm font-semibold hover:border-accent-400">
                    <SportIcon icon={s.icon} className="size-4" />
                    {s.name}
                  </Link>
                ))}
              </div>
            </section>
          ) : null}

          {results.events.length ? (
            <section>
              <SectionHeader title={t.search.events} />
              <EventGrid events={results.events} />
            </section>
          ) : null}

          {[
            { key: "teams", title: t.search.teams, type: "TEAM" as const, items: results.teams.map((x) => ({ id: x.id, name: x.name, sub: x.sport, img: x.logoUrl })) },
            { key: "athletes", title: t.search.athletes, type: "ATHLETE" as const, items: results.athletes.map((x) => ({ id: x.id, name: x.name, sub: x.sport, img: x.photoUrl })) },
            { key: "competitions", title: t.search.competitions, type: "COMPETITION" as const, items: results.competitions.map((x) => ({ id: x.id, name: x.name, sub: x.sport, img: null })) },
          ].map((group) =>
            group.items.length ? (
              <section key={group.key}>
                <SectionHeader title={group.title} />
                <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                  {group.items.map((it) => (
                    <li key={it.id} className="flex items-center gap-3 rounded-[var(--radius-md)] border border-line bg-ink-850 p-3">
                      <Avatar url={it.img} name={it.name} />
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-semibold text-white">{it.name}</p>
                        <p className="truncate text-xs text-muted">{it.sub}</p>
                      </div>
                      <FollowButton targetType={group.type} targetId={it.id} initial={followed.has(`${group.type}:${it.id}`)} />
                    </li>
                  ))}
                </ul>
              </section>
            ) : null,
          )}
        </div>
      )}
    </div>
  );
}
