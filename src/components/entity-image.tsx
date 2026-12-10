"use client";

import { useEffect, useState } from "react";
import { cn } from "@/lib/cn";

/** One placeholder rule for the whole app: the short name (up to 3 letters) or the initials. */
export function entityInitials(name: string, shortName?: string | null) {
  const short = shortName?.trim();
  if (short) return short.slice(0, 3).toUpperCase();
  const words = name.split(/[\s-]+/).filter(Boolean);
  if (words.length === 1) return words[0]!.slice(0, 3).toUpperCase();
  return words
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase();
}

/**
 * Crest, competition logo or athlete photo with the same neutral placeholder everywhere.
 * If the image is missing or fails to load (provider CDN down, blocked file), the placeholder is
 * shown instead of a broken-image icon or an empty circle.
 *
 * Crests and logos are never cropped (object-contain with padding); photos fill the circle.
 */
export function EntityImage({
  src,
  name,
  shortName,
  variant = "crest",
  className,
  textClassName,
}: {
  src: string | null | undefined;
  name: string;
  shortName?: string | null;
  variant?: "crest" | "photo";
  className?: string;
  textClassName?: string;
}) {
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [src]);
  const show = Boolean(src) && !failed;
  return (
    <span
      className={cn("relative flex shrink-0 items-center justify-center overflow-hidden rounded-full border border-white/15 bg-ink-800", className)}
      data-entity-image={show ? "image" : "placeholder"}
      title={name}
    >
      {show ? (
        // eslint-disable-next-line @next/next/no-img-element -- remote crests (SVG/PNG) from provider CDNs, no optimizer needed
        <img
          src={src!}
          alt={name}
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className={cn("size-full", variant === "photo" ? "object-cover object-top" : "object-contain p-[12%]")}
        />
      ) : (
        <span aria-label={name} className={cn("font-display font-black leading-none tracking-tight text-white/85", textClassName)}>
          {entityInitials(name, shortName)}
        </span>
      )}
    </span>
  );
}
