"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Heart } from "lucide-react";
import { useI18n, useSession } from "@/components/providers";
import { TgEventList } from "@/components/tg/tg-list";
import { useTelegram } from "@/components/tg/tg-shell";
import { EmptyState, Spinner } from "@/components/ui/feedback";
import { buttonClass } from "@/components/ui/button";
import { api } from "@/lib/api-client";
import type { FavoriteDTO } from "@/lib/types";

export default function TgFavorites() {
  const { t } = useI18n();
  const { user } = useSession();
  const { mode } = useTelegram();
  const [items, setItems] = useState<FavoriteDTO[] | null>(null);

  useEffect(() => {
    if (!user) return;
    api<FavoriteDTO[]>("/api/favorites")
      .then((r) => setItems(r.data))
      .catch(() => setItems([]));
  }, [user]);

  if (!user)
    return mode === "loading" ? (
      <div className="flex justify-center py-16">
        <Spinner />
      </div>
    ) : (
      <EmptyState
        icon={<Heart className="size-5" />}
        title={t.common.signInRequired}
        action={
          <Link href="/login?next=/tg/favorites" className={buttonClass("primary")}>
            {t.nav.signIn}
          </Link>
        }
      />
    );

  const events = (items ?? []).filter((f) => f.targetType === "EVENT" && f.event).map((f) => f.event!);
  const followed = (items ?? []).filter((f) => f.targetType !== "EVENT");

  return (
    <div className="space-y-7 pt-2">
      <h1 className="font-display text-2xl font-black text-white">{t.nav.favorites}</h1>
      {items === null ? (
        <div className="flex justify-center py-10">
          <Spinner />
        </div>
      ) : (
        <>
          <section>
            <h2 className="mb-3 font-display text-base font-bold text-white">{t.profile.savedEvents}</h2>
            {events.length ? <TgEventList events={events} /> : <p className="text-sm text-muted">{t.profile.noSaved}</p>}
          </section>
          {followed.length ? (
            <section>
              <h2 className="mb-3 font-display text-base font-bold text-white">{t.common.following}</h2>
              <div className="flex flex-wrap gap-2">
                {followed.map((f) => (
                  <span key={f.id} className="rounded-full border border-line bg-ink-850 px-3 py-1.5 text-sm">
                    {f.label}
                  </span>
                ))}
              </div>
            </section>
          ) : null}
        </>
      )}
    </div>
  );
}
