"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Plus } from "lucide-react";
import { useI18n, useSession, useToast } from "@/components/providers";
import { api } from "@/lib/api-client";
import { cn } from "@/lib/cn";
import type { TargetType } from "@/lib/types";

/** Follow/unfollow a sport, team, athlete or competition (stored as a Favorite). */
export function FollowButton({ targetType, targetId, initial, className }: { targetType: Exclude<TargetType, "EVENT">; targetId: string; initial: boolean; className?: string }) {
  const { t } = useI18n();
  const { user } = useSession();
  const toast = useToast();
  const router = useRouter();
  const [on, setOn] = useState(initial);
  const [busy, setBusy] = useState(false);

  const toggle = async () => {
    if (!user) {
      router.push(`/login?next=${encodeURIComponent(window.location.pathname + window.location.search)}`);
      return;
    }
    setBusy(true);
    try {
      if (on) await api(`/api/favorites/${targetId}?targetType=${targetType}`, { method: "DELETE" });
      else await api("/api/favorites", { method: "POST", json: { targetType, targetId } });
      setOn(!on);
    } catch {
      toast("error", t.common.error);
    } finally {
      setBusy(false);
    }
  };

  return (
    <button
      type="button"
      onClick={toggle}
      disabled={busy}
      aria-pressed={on}
      className={cn(
        "inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full border px-3 text-xs font-semibold transition-colors disabled:opacity-60",
        on ? "border-accent bg-accent/15 text-white" : "border-line-strong text-fg/80 hover:border-accent-400 hover:text-white",
        className,
      )}
    >
      {on ? <Check className="size-3.5" /> : <Plus className="size-3.5" />}
      {on ? t.common.following : t.common.follow}
    </button>
  );
}
