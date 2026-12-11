"use client";

import { ExternalLink } from "lucide-react";
import { useI18n } from "@/components/providers";
import { buttonClass } from "@/components/ui/button";
import { getWebApp } from "@/components/tg/telegram";
import { cn } from "@/lib/cn";
import type { OfficialWatchDTO } from "@/lib/types";

/**
 * "Watch on <official platform>" — links to the rights holder's own service (UFC Fight Pass,
 * Setanta Sports, ZO'R TV …). It never pretends to be ACHİ TV's player: the label names the
 * platform, the hint says a sign-in/subscription may be needed, and it opens outside the app.
 */
export function OfficialWatch({ links, compact = false, className }: { links: OfficialWatchDTO[]; compact?: boolean; className?: string }) {
  const { t } = useI18n();
  if (!links.length) return null;
  const open = (url: string) => (e: React.MouseEvent) => {
    const app = getWebApp();
    if (!app) return; // normal browser: the anchor opens a new tab
    e.preventDefault();
    app.openLink(url);
  };
  return (
    <div className={cn("w-full max-w-md", className)} data-testid="official-watch">
      {!compact ? <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-fg/70">{t.event.officialWatchTitle}</p> : null}
      <div className="flex flex-wrap justify-center gap-2">
        {links.map((l) => (
          <a key={l.platform} href={l.url} target="_blank" rel="noopener noreferrer" onClick={open(l.url)} className={buttonClass("outline", "sm")} data-platform={l.platform}>
            <ExternalLink className="size-4" />
            {l.name}
            <span className="text-xs font-normal text-muted">· {l.access === "FREE" ? t.event.officialWatchFree : t.event.officialWatchSubscription}</span>
          </a>
        ))}
      </div>
      {!compact ? <p className="mt-2 text-xs leading-relaxed text-fg/60">{t.event.officialWatchHint}</p> : null}
    </div>
  );
}
