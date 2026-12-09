import Image from "next/image";
import { cn } from "@/lib/cn";
import { sportArtwork } from "@/lib/sport-assets";
import type { EventCardDTO, ParticipantDTO } from "@/lib/types";

function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase();
}

function Crest({ p, size }: { p: ParticipantDTO; size: "xs" | "sm" | "lg" }) {
  const dim = size === "lg" ? "size-16 md:size-20 text-xl md:text-2xl" : size === "sm" ? "size-12 text-sm" : "size-7 text-[9px]";
  if (p.logoUrl)
    return (
      <span className={cn("relative overflow-hidden rounded-full border border-white/20 bg-ink-950/60 shadow-lg backdrop-blur", dim)}>
        <Image src={p.logoUrl} alt={p.name} fill sizes="80px" className="object-contain p-1.5" />
      </span>
    );
  return (
    <span className={cn("flex items-center justify-center rounded-full border border-white/20 bg-ink-950/55 font-display font-black text-white shadow-lg backdrop-blur-md", dim)}>
      {p.shortName?.slice(0, 3) ?? initials(p.name)}
    </span>
  );
}

/**
 * Event cover. Uses the image uploaded for the event when there is one; otherwise the licensed
 * photograph for the event's sport (public/assets, see ASSETS.md) with the competitors' crests.
 */
export function EventArtwork({ event, size = "card", priority, className }: { event: EventCardDTO; size?: "thumb" | "card" | "hero"; priority?: boolean; className?: string }) {
  const crest = size === "hero" ? "lg" : size === "card" ? "sm" : "xs";
  const home = event.participants.find((p) => p.side === "HOME");
  const away = event.participants.find((p) => p.side === "AWAY");
  const solo = event.participants.filter((p) => p.side === "PARTICIPANT").slice(0, 2);
  const pair = home && away ? [home, away] : solo.length === 2 ? solo : null;
  const sizes = size === "hero" ? "100vw" : size === "thumb" ? "160px" : "(min-width: 1280px) 25vw, (min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw";

  if (event.imageUrl) {
    return (
      <div className={cn("relative overflow-hidden bg-ink-800", className)}>
        <Image src={event.imageUrl} alt={event.title} fill priority={priority} sizes={sizes} className="object-cover" />
      </div>
    );
  }

  const art = sportArtwork(event.sport.icon);
  return (
    <div className={cn("relative overflow-hidden bg-ink-800", className)} aria-hidden>
      <Image src={size === "hero" ? art.banner : art.thumbnail} alt="" fill priority={priority} sizes={sizes} className="object-cover" />
      <div className="absolute inset-0 bg-gradient-to-t from-ink-950/85 via-ink-950/35 to-ink-950/10" />
      {pair && size !== "hero" ? (
        <div className={cn("absolute inset-0 flex items-center justify-center", crest === "xs" ? "gap-1.5" : "gap-3 md:gap-5")}>
          <Crest p={pair[0]!} size={crest} />
          <span className={cn("font-display font-black tracking-widest text-white/80 drop-shadow", crest === "xs" ? "text-[8px]" : "text-xs")}>VS</span>
          <Crest p={pair[1]!} size={crest} />
        </div>
      ) : null}
    </div>
  );
}
