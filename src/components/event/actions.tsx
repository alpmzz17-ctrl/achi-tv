"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Bell, BellRing, Bookmark, BookmarkCheck, Share2 } from "lucide-react";
import { useI18n, useSession, useToast } from "@/components/providers";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";

function useRequireUser() {
  const { user } = useSession();
  const router = useRouter();
  const toast = useToast();
  const { t } = useI18n();
  return () => {
    if (user) return true;
    toast("info", t.common.signInRequired);
    router.push(`/login?next=${encodeURIComponent(window.location.pathname)}`);
    return false;
  };
}

export function FavoriteButton({ eventId, compact, className }: { eventId: string; compact?: boolean; className?: string }) {
  const { favoriteEvents, toggleFavoriteEvent } = useSession();
  const { t } = useI18n();
  const toast = useToast();
  const requireUser = useRequireUser();
  const [busy, setBusy] = useState(false);
  const active = favoriteEvents.has(eventId);
  const Icon = active ? BookmarkCheck : Bookmark;
  async function onClick(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    if (!requireUser()) return;
    setBusy(true);
    try {
      const on = await toggleFavoriteEvent(eventId);
      toast("success", on ? t.common.saved : t.event.addFavorite);
    } catch {
      toast("error", t.common.error);
    } finally {
      setBusy(false);
    }
  }
  if (compact)
    return (
      <button onClick={onClick} disabled={busy} aria-pressed={active} aria-label={active ? t.event.removeFavorite : t.event.addFavorite} className={cn("flex size-9 items-center justify-center rounded-full border border-white/10 bg-black/40 backdrop-blur transition-colors hover:bg-black/60", active ? "text-accent-300" : "text-white/80", className)}>
        <Icon className="size-4" />
      </button>
    );
  return (
    <Button variant={active ? "secondary" : "outline"} onClick={onClick} loading={busy} aria-pressed={active} className={className}>
      <Icon className={cn("size-4", active && "text-accent-300")} />
      {active ? t.event.removeFavorite : t.event.addFavorite}
    </Button>
  );
}

export function ReminderButton({ eventId, size = "md", className, iconOnly = false }: { eventId: string; size?: "sm" | "md"; className?: string; iconOnly?: boolean }) {
  const { reminders, toggleReminder } = useSession();
  const { t } = useI18n();
  const toast = useToast();
  const requireUser = useRequireUser();
  const [busy, setBusy] = useState(false);
  const active = reminders.has(eventId);
  async function onClick(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    if (!requireUser()) return;
    setBusy(true);
    try {
      const on = await toggleReminder(eventId);
      toast("success", on ? t.common.reminderOn : t.common.remind);
    } catch {
      toast("error", t.common.error);
    } finally {
      setBusy(false);
    }
  }
  return (
    <Button
      variant={active ? "secondary" : "outline"}
      size={iconOnly ? "icon" : size}
      onClick={onClick}
      loading={busy}
      aria-pressed={active}
      aria-label={iconOnly ? (active ? t.common.reminderOn : t.common.remind) : undefined}
      className={cn(iconOnly && "size-9 rounded-full", className)}
    >
      {busy && iconOnly ? null : active ? <BellRing className="size-4 text-accent-300" /> : <Bell className="size-4" />}
      {iconOnly ? null : active ? t.common.reminderOn : t.common.remind}
    </Button>
  );
}

export function ShareButton({ title, path, className }: { title: string; path: string; className?: string }) {
  const { t } = useI18n();
  const toast = useToast();
  async function onClick() {
    const url = `${window.location.origin}${path}`;
    try {
      if (navigator.share) {
        await navigator.share({ title, text: `${title} — ${t.event.shareText}`, url });
        return;
      }
    } catch {
      return; // user cancelled
    }
    try {
      await navigator.clipboard.writeText(url);
      toast("success", t.common.copied);
    } catch {
      toast("error", t.common.error);
    }
  }
  return (
    <Button variant="ghost" onClick={onClick} className={className} aria-label={t.common.share}>
      <Share2 className="size-4" />
      <span className="hidden sm:inline">{t.common.share}</span>
    </Button>
  );
}
