import type { Metadata } from "next";
import Link from "next/link";
import { getI18n } from "@/server/i18n";
import { prisma } from "@/server/db";
import { SPORT_PHOTO_CREDITS, UNSPLASH_LICENSE_URL, sportArtwork } from "@/lib/sport-assets";
import { EntityImage } from "@/components/entity-image";

export const revalidate = 3600;

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t.credits.title, alternates: { canonical: "/credits" } };
}

const safe = (u: string | null) => (u && /^https:\/\//i.test(u) ? u : undefined);

/** Attribution page required by CC BY licences, and the trademark notice for official crests. */
export default async function CreditsPage() {
  const { t } = await getI18n();
  const open = await prisma.assetRecord.findMany({
    where: { kind: { not: "SPORT_IMAGE" }, url: { not: null }, OR: [{ rightsOverride: null, rights: "OPEN_LICENSE" }, { rightsOverride: "OPEN_LICENSE" }] },
    orderBy: [{ kind: "asc" }, { entityName: "asc" }],
    take: 1000,
  });

  return (
    <div className="container-page max-w-4xl py-10 md:py-16">
      <h1 className="font-display text-3xl font-black tracking-tight text-white md:text-4xl">{t.credits.title}</h1>
      <p className="mt-3 leading-relaxed text-muted">{t.credits.intro}</p>

      <h2 className="mb-4 mt-10 font-display text-xl font-bold text-white">{t.credits.entityImages}</h2>
      {open.length ? (
        <ul className="grid gap-3 sm:grid-cols-2">
          {open.map((r) => (
            <li key={r.id} className="surface flex items-center gap-3 p-3 text-sm">
              <EntityImage src={r.url} name={r.entityName} variant={r.kind === "ATHLETE_PHOTO" ? "photo" : "crest"} className="size-12" textClassName="text-xs" />
              <div className="min-w-0">
                <p className="font-semibold text-white">{r.entityName}</p>
                {r.author ? <p className="truncate text-xs text-muted">{`${t.credits.author}: ${r.author}`}</p> : null}
                <p className="text-xs text-muted">
                  {`${t.credits.license}: `}
                  {safe(r.licenseUrl) ? (
                    <a href={safe(r.licenseUrl)} target="_blank" rel="noreferrer noopener license" className="text-accent-300 hover:underline">
                      {r.license}
                    </a>
                  ) : (
                    r.license
                  )}
                  {safe(r.sourceUrl) ? (
                    <>
                      {" · "}
                      <a href={safe(r.sourceUrl)} target="_blank" rel="noreferrer noopener" className="text-accent-300 hover:underline">
                        {t.credits.source}
                      </a>
                    </>
                  ) : null}
                </p>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-muted">{t.credits.empty}</p>
      )}

      <h2 className="mb-4 mt-10 font-display text-xl font-bold text-white">{t.credits.sportPhotos}</h2>
      <ul className="grid gap-3 sm:grid-cols-2">
        {Object.entries(SPORT_PHOTO_CREDITS).map(([key, c]) => (
          <li key={key} className="surface flex items-center gap-3 p-3 text-sm">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={sportArtwork(key).thumbnail} alt="" className="h-12 w-20 rounded-[var(--radius-sm)] object-cover" />
            <div className="min-w-0">
              <p className="font-semibold capitalize text-white">{key}</p>
              <p className="text-xs text-muted">
                {`${t.credits.author}: ${c.author} · `}
                <a href={c.page} target="_blank" rel="noreferrer noopener" className="text-accent-300 hover:underline">
                  Unsplash
                </a>
                {" · "}
                <a href={UNSPLASH_LICENSE_URL} target="_blank" rel="noreferrer noopener license" className="hover:underline">
                  Unsplash License
                </a>
              </p>
            </div>
          </li>
        ))}
      </ul>

      <p className="mt-10 border-t border-line pt-6 text-sm leading-relaxed text-muted">
        {t.credits.trademarks}{" "}
        <Link href="/takedown" className="text-accent-300 hover:underline">
          {t.footer.takedown}
        </Link>
      </p>
    </div>
  );
}
