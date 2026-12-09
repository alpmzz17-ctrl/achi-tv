"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ExternalLink, UserRound } from "lucide-react";
import { useI18n, useSession, useToast } from "@/components/providers";
import { useTelegram } from "@/components/tg/tg-shell";
import { EmptyState, Spinner } from "@/components/ui/feedback";
import { Select, Switch } from "@/components/ui/form";
import { buttonClass } from "@/components/ui/button";
import { LOCALES, LOCALE_LABELS, type Locale } from "@/lib/i18n/config";
import { api } from "@/lib/api-client";
import type { PreferencesDTO } from "@/lib/types";

export default function TgProfile() {
  const { t, locale, setLocale } = useI18n();
  const { user } = useSession();
  const { mode, app } = useTelegram();
  const toast = useToast();
  const [prefs, setPrefs] = useState<PreferencesDTO | null>(null);

  useEffect(() => {
    if (!user) return;
    api<PreferencesDTO>("/api/notifications/preferences")
      .then((r) => setPrefs(r.data))
      .catch(() => {});
  }, [user]);

  if (!user)
    return mode === "loading" ? (
      <div className="flex justify-center py-16">
        <Spinner />
      </div>
    ) : (
      <EmptyState
        icon={<UserRound className="size-5" />}
        title={t.common.signInRequired}
        action={
          <Link href="/login?next=/tg/profile" className={buttonClass("primary")}>
            {t.nav.signIn}
          </Link>
        }
      />
    );

  const update = async (patch: Partial<PreferencesDTO>) => {
    if (!prefs) return;
    const prev = prefs;
    setPrefs({ ...prefs, ...patch });
    try {
      setPrefs((await api<PreferencesDTO>("/api/notifications/preferences", { method: "PUT", json: patch })).data);
    } catch {
      setPrefs(prev);
      toast("error", t.common.error);
    }
  };

  const site = typeof window !== "undefined" ? `${window.location.origin}/profile` : "/profile";

  return (
    <div className="space-y-6 pt-2">
      <div className="flex items-center gap-3">
        {user.avatarUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={user.avatarUrl} alt="" className="size-14 rounded-full object-cover" />
        ) : (
          <span className="flex size-14 items-center justify-center rounded-full bg-accent/20 font-display text-xl font-bold text-accent-300">{user.displayName.slice(0, 1).toUpperCase()}</span>
        )}
        <div className="min-w-0">
          <p className="truncate font-display text-lg font-bold text-white">{user.displayName}</p>
          {user.telegramUsername ? <p className="text-sm text-muted">@{user.telegramUsername}</p> : null}
        </div>
      </div>

      <div className="surface space-y-3 p-4">
        <label htmlFor="tg-lang" className="text-sm font-semibold">
          {t.profile.language}
        </label>
        <Select id="tg-lang" value={locale} onChange={(e) => void setLocale(e.target.value as Locale)}>
          {LOCALES.map((l) => (
            <option key={l} value={l}>
              {LOCALE_LABELS[l].name}
            </option>
          ))}
        </Select>
      </div>

      <div className="surface space-y-4 p-4">
        <p className="font-display font-bold text-white">{t.profile.notifications}</p>
        {prefs ? (
          <>
            <Switch checked={prefs.telegramEnabled} onChange={(v) => void update({ telegramEnabled: v })} label={t.profile.telegramDelivery} />
            <Switch checked={prefs.notifyStartingSoon} onChange={(v) => void update({ notifyStartingSoon: v })} label={t.profile.notifyStartingSoon} />
            <Switch checked={prefs.notifyLive} onChange={(v) => void update({ notifyLive: v })} label={t.profile.notifyLive} />
            <Switch checked={prefs.notifyNewEvents} onChange={(v) => void update({ notifyNewEvents: v })} label={t.profile.notifyNewEvents} />
            <Switch checked={prefs.notifyStatusChange} onChange={(v) => void update({ notifyStatusChange: v })} label={t.profile.notifyStatusChange} />
            <Switch checked={prefs.notifyAnnouncements} onChange={(v) => void update({ notifyAnnouncements: v })} label={t.profile.notifyAnnouncements} />
          </>
        ) : (
          <Spinner />
        )}
      </div>

      <button
        type="button"
        onClick={() => (app ? app.openLink(site) : window.open(site, "_blank", "noopener"))}
        className={buttonClass("outline", "md", "w-full")}
      >
        <ExternalLink className="size-4" />
        {t.profile.title}
      </button>
    </div>
  );
}
