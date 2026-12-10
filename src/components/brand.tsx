import Link from "next/link";
import { cn } from "@/lib/cn";

/**
 * The original ACHİ TV logo supplied by the owner (public/brand/achi-tv-logo.png, unchanged).
 * The UI uses downscaled copies of the same file (scripts/assets/brand-logo.mjs); the artwork itself
 * is never redrawn, cropped or recoloured.
 */
export const BRAND_LOGO = {
  original: "/brand/achi-tv-logo.png",
  small: "/brand/achi-tv-logo-160.webp",
  large: "/brand/achi-tv-logo-384.webp",
  png512: "/brand/achi-tv-logo-512.png",
};

const SIZES = { sm: 40, md: 48, lg: 96, xl: 160 } as const;

export function BrandLogo({ size = "sm", className, priority }: { size?: keyof typeof SIZES; className?: string; priority?: boolean }) {
  const px = SIZES[size];
  return (
    // eslint-disable-next-line @next/next/no-img-element -- static brand file, already sized
    <img
      src={px > 80 ? BRAND_LOGO.large : BRAND_LOGO.small}
      width={px}
      height={px}
      alt="ACHİ TV"
      decoding="async"
      fetchPriority={priority ? "high" : undefined}
      className={cn("shrink-0 select-none rounded-full", className)}
      style={{ width: px, height: px }}
      draggable={false}
    />
  );
}

export function BrandMark({ className, href = "/", size = "sm" }: { className?: string; compact?: boolean; href?: string; size?: keyof typeof SIZES }) {
  return (
    <Link href={href} className={cn("inline-flex items-center", className)} aria-label="ACHİ TV">
      <BrandLogo size={size} priority />
    </Link>
  );
}
