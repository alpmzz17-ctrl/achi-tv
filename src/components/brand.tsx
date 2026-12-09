import Link from "next/link";
import { cn } from "@/lib/cn";

/**
 * Temporary ACHİ TV wordmark. No official logo asset was supplied with the project;
 * drop the final artwork into /public/brand/ and replace this component.
 */
export function BrandMark({ className, compact = false, href = "/" }: { className?: string; compact?: boolean; href?: string }) {
  return (
    <Link href={href} className={cn("group inline-flex items-center gap-2.5", className)} aria-label="ACHİ TV">
      <span className="relative flex size-8 items-center justify-center rounded-[9px] bg-accent shadow-[0_6px_18px_-6px_rgb(47_123_255/0.9)]">
        <svg viewBox="0 0 24 24" className="size-4 text-white" fill="currentColor" aria-hidden>
          <path d="M8 5.5v13a.8.8 0 0 0 1.2.7l10.4-6.5a.8.8 0 0 0 0-1.4L9.2 4.8A.8.8 0 0 0 8 5.5Z" />
        </svg>
      </span>
      {!compact ? (
        <span className="font-display text-[19px] font-black leading-none tracking-tight text-white">
          ACHİ<span className="ml-1 text-accent-400">TV</span>
        </span>
      ) : null}
    </Link>
  );
}
