import Image from "next/image";
import Link from "next/link";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import { SportIcon } from "@/components/sport-icon";
import { AMBIENT_ART, sportArtwork } from "@/lib/sport-assets";
import { cn } from "@/lib/cn";
import type { SportDTO } from "@/lib/types";
import type { Dictionary } from "@/lib/i18n";
import type { Locale } from "@/lib/i18n/config";
import { pluralForm } from "@/lib/format";

export function SportRail({ sports, t, locale }: { sports: SportDTO[]; t: Dictionary; locale: Locale }) {
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-8">
      {sports.map((s) => (
        <Link
          key={s.slug}
          href={`/sport/${s.slug}`}
          className="group relative isolate flex aspect-square flex-col justify-end gap-1.5 overflow-hidden rounded-[var(--radius-lg)] border border-line bg-ink-850 p-3.5 transition-[border-color,transform] duration-200 hover:-translate-y-0.5 hover:border-line-strong"
        >
          <Image
            src={s.imageUrl ?? sportArtwork(s.icon).square}
            alt=""
            fill
            sizes="(min-width: 1280px) 12vw, (min-width: 1024px) 25vw, (min-width: 640px) 33vw, 50vw"
            className="-z-10 object-cover transition-transform duration-500 group-hover:scale-105"
          />
          <span className="absolute inset-0 -z-10 bg-gradient-to-t from-ink-950 via-ink-950/35 to-transparent" />
          <span
            className="absolute left-3 top-3 flex size-9 items-center justify-center rounded-[var(--radius-md)] border border-white/10 bg-ink-950/60 backdrop-blur"
            style={{ color: s.accent ?? "var(--color-accent-300)" }}
          >
            <SportIcon icon={s.icon} className="size-5" />
          </span>
          <span className="font-display text-[15px] font-bold leading-tight text-white">{s.name}</span>
          <span className="flex items-center gap-2 text-xs text-fg/70">
            {s.liveCount ? (
              <span className="flex items-center gap-1 font-semibold text-live">
                <span className="size-1.5 rounded-full bg-live" />
                {s.liveCount} {pluralForm(s.liveCount, locale, t.common.liveCount)}
              </span>
            ) : null}
            {s.upcomingCount ? (
              <span>
                {s.upcomingCount} {pluralForm(s.upcomingCount, locale, t.common.upcomingCount)}
              </span>
            ) : null}
            {!s.liveCount && !s.upcomingCount ? <span>—</span> : null}
          </span>
        </Link>
      ))}
    </div>
  );
}

type Banner = { id: string; title: unknown; subtitle: unknown; ctaLabel: unknown; ctaUrl: string | null; imageUrl: string | null };

/** Admin-managed promotional banners. Text fields are localized JSON resolved by the caller. */
export function BannerStrip({ banners, className }: { banners: (Omit<Banner, "title" | "subtitle" | "ctaLabel"> & { title: string; subtitle: string; ctaLabel: string })[]; className?: string }) {
  if (!banners.length) return null;
  return (
    <div className={cn("grid gap-4", banners.length > 1 ? "md:grid-cols-2" : "", className)}>
      {banners.map((b) => {
        const internal = b.ctaUrl?.startsWith("/");
        const body = (
          <div className="relative isolate flex min-h-40 flex-col justify-end overflow-hidden rounded-[var(--radius-lg)] border border-line bg-ink-850 p-6">
            {b.imageUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={b.imageUrl} alt="" className="absolute inset-0 -z-10 size-full object-cover" />
            ) : (
              <Image src={AMBIENT_ART} alt="" fill sizes="(min-width: 768px) 50vw, 100vw" className="-z-10 object-cover" />
            )}
            <div className="absolute inset-0 -z-10 bg-gradient-to-r from-ink-950/90 to-ink-950/20" />
            <h3 className="font-display text-xl font-bold text-white">{b.title}</h3>
            {b.subtitle ? <p className="mt-1 max-w-md text-sm text-fg/75">{b.subtitle}</p> : null}
            {b.ctaUrl && b.ctaLabel ? (
              <span className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-accent-300">
                {b.ctaLabel}
                {internal ? <ArrowRight className="size-4" /> : <ArrowUpRight className="size-4" />}
              </span>
            ) : null}
          </div>
        );
        if (!b.ctaUrl) return <div key={b.id}>{body}</div>;
        return internal ? (
          <Link key={b.id} href={b.ctaUrl} className="block transition-opacity hover:opacity-95">
            {body}
          </Link>
        ) : (
          <a key={b.id} href={b.ctaUrl} target="_blank" rel="noopener noreferrer" className="block transition-opacity hover:opacity-95">
            {body}
          </a>
        );
      })}
    </div>
  );
}
