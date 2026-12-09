import type { CSSProperties } from "react";
import { cn } from "@/lib/cn";
import { SPORT_ICON_KEYS, sportIconUrl } from "@/lib/sport-assets";

export { SPORT_ICON_KEYS };

/**
 * Sport glyph from the Phosphor duotone set (public/assets/icons/sports, MIT licensed).
 * Rendered as a CSS mask so it inherits `currentColor` — including the 20 % duotone layer —
 * which keeps one consistent icon style across the site, admin and Mini App.
 */
export function SportIcon({ icon, className, style }: { icon: string; className?: string; style?: CSSProperties }) {
  const url = `url("${sportIconUrl(icon)}")`;
  return (
    <span
      aria-hidden
      className={cn("inline-block shrink-0 bg-current [mask-position:center] [mask-repeat:no-repeat] [mask-size:contain]", className ?? "size-5")}
      style={{ maskImage: url, WebkitMaskImage: url, ...style }}
    />
  );
}
