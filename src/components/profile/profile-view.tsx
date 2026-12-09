"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Bell, Camera, CheckCheck, ExternalLink, Send, Trash2, UserRound } from "lucide-react";
import { useI18n, useSession, useToast } from "@/components/providers";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Switch } from "@/components/ui/form";
import { EmptyState } from "@/components/ui/feedback";
import { EventGrid } from "@/components/event/event-card";
import { SportIcon } from "@/components/sport-icon";
import { LOCALES, LOCALE_LABELS, type Locale } from "@/lib/i18n/config";
import { api, ApiClientError } from "@/lib/api-client";
import { cn } from "@/lib/cn";
import type { FavoriteDTO, MeDTO, NotificationDTO, PreferencesDTO, SportDTO } from "@/lib/types";

const TIMEZONES = ["Asia/Tashkent", "Asia/Samarkand", "Asia/Almaty", "Asia/Bishkek", "Asia/Dushanbe", "Asia/Ashgabat", "Asia/Baku", "Asia/Dubai", "Europe/Istanbul", "Europe/Moscow", "Europe/London", "Europe/Berlin", "America/New_York", "UTC"];

function Card({ id, title, children, action }: { id?: string; title: string; children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <section id={id} className="surface scroll-mt-24 p-5 md:p-6">
      <div className="mb-5 flex items-center justify-between gap-3">
        <h2 className="font-display text-lg font-bold text-white">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

export function ProfileView({
  me,
  sports,
  favorites: initialFavorites,
  preferences: initialPrefs,
  inbox: initialInbox,
  unread: initialUnread,
  telegramConfigured,
}: {
  me: MeDTO;
  sports: SportDTO[];
  favorites: FavoriteDTO[];
  preferences: PreferencesDTO;
  inbox: NotificationDTO[];
  unread: number;
  telegramConfigured: boolean;
}) {
  const { t, locale, setLocale } = useI18n();
  const { setUser } = useSession();
  const toast = useToast();
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);

  const [displayName, setDisplayName] = useState(me.displayName);
  const [avatarUrl, setAvatarUrl] = useState(me.avatarUrl);
  const [timezone, setTimezone] = useState(me.timezone);
  const [savingAccount, setSavingAccount] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [prefs, setPrefs] = useState(initialPrefs);
  const [favorites, setFavorites] = useState(initialFavorites);
  const [inbox, setInbox] = useState(initialInbox);
  const [unread, setUnread] = useState(initialUnread);
  const [linkUrl, setLinkUrl] = useState<string | null>(null);
  const [linking, setLinking] = useState(false);

  const fail = (err: unknown) => toast("error", err instanceof ApiClientError ? err.message : t.common.error);

  const saveAccount = async () => {
    setSavingAccount(true);
    try {
      const r = await api<{ user: MeDTO }>("/api/auth/me", { method: "PATCH", json: { displayName, timezone } });
      setUser(r.data.user);
      document.cookie = `achi_tz=${encodeURIComponent(timezone)}; path=/; max-age=31536000; samesite=lax`;
      toast("success", t.profile.saved);
      router.refresh();
    } catch (err) {
      fail(err);
    } finally {
      setSavingAccount(false);
    }
  };

  const uploadAvatar = async (file: File) => {
    setUploading(true);
    try {
      const fd = new FormData();
      fd.set("file", file);
      fd.set("purpose", "avatar");
      const up = await api<{ id: string; url: string }>("/api/media", { method: "POST", body: fd });
      const r = await api<{ user: MeDTO }>("/api/auth/me", { method: "PATCH", json: { avatarId: up.data.id } });
      setAvatarUrl(r.data.user.avatarUrl);
      setUser(r.data.user);
      toast("success", t.profile.saved);
    } catch (err) {
      fail(err);
    } finally {
      setUploading(false);
    }
  };

  const updatePref = async (patch: Partial<PreferencesDTO>) => {
    const prev = prefs;
    setPrefs({ ...prefs, ...patch });
    try {
      const r = await api<PreferencesDTO>("/api/notifications/preferences", { method: "PUT", json: patch });
      setPrefs(r.data);
    } catch (err) {
      setPrefs(prev);
      fail(err);
    }
  };

  const connectTelegram = async () => {
    setLinking(true);
    try {
      const r = await api<{ url: string }>("/api/auth/telegram/link", { method: "POST" });
      setLinkUrl(r.data.url);
      window.open(r.data.url, "_blank", "noopener,noreferrer");
    } catch (err) {
      fail(err);
    } finally {
      setLinking(false);
    }
  };

  const followedSports = new Set(favorites.filter((f) => f.targetType === "SPORT").map((f) => f.targetId));
  const toggleSport = async (s: SportDTO) => {
    try {
      if (followedSports.has(s.id)) {
        await api(`/api/favorites/${s.id}?targetType=SPORT`, { method: "DELETE" });
        setFavorites((fs) => fs.filter((f) => !(f.targetType === "SPORT" && f.targetId === s.id)));
      } else {
        const r = await api<FavoriteDTO>("/api/favorites", { method: "POST", json: { targetType: "SPORT", targetId: s.id } });
        setFavorites((fs) => [...fs, { ...r.data, label: s.name, slug: s.slug }]);
      }
    } catch (err) {
      fail(err);
    }
  };

  const removeFavorite = async (f: FavoriteDTO) => {
    try {
      await api(`/api/favorites/${f.id}`, { method: "DELETE" });
      setFavorites((fs) => fs.filter((x) => x.id !== f.id));
    } catch (err) {
      fail(err);
    }
  };

  const markAllRead = async () => {
    try {
      await api("/api/notifications/read", { method: "POST", json: { ids: "all" } });
      const now = new Date().toISOString();
      setInbox((items) => items.map((n) => ({ ...n, readAt: n.readAt ?? now })));
      setUnread(0);
    } catch (err) {
      fail(err);
    }
  };

  const openNotification = async (n: NotificationDTO) => {
    if (!n.readAt) {
      setInbox((items) => items.map((x) => (x.id === n.id ? { ...x, readAt: new Date().toISOString() } : x)));
      setUnread((u) => Math.max(0, u - 1));
      void api("/api/notifications/read", { method: "POST", json: { ids: [n.id] } }).catch(() => {});
    }
    if (n.url?.startsWith("/")) router.push(n.url);
  };

  const savedEvents = favorites.filter((f) => f.targetType === "EVENT" && f.event).map((f) => f.event!);
  const teams = favorites.filter((f) => f.targetType === "TEAM");
  const athletes = favorites.filter((f) => f.targetType === "ATHLETE");
  const competitions = favorites.filter((f) => f.targetType === "COMPETITION");
  const tzOptions = TIMEZONES.includes(timezone) ? TIMEZONES : [timezone, ...TIMEZONES];

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
      <div className="min-w-0 space-y-6">
        <Card title={t.profile.account}>
          <div className="flex flex-col gap-6 sm:flex-row">
            <div className="flex flex-col items-center gap-3">
              <div className="relative size-24 overflow-hidden rounded-full border border-line-strong bg-ink-800">
                {avatarUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={avatarUrl} alt="" className="size-full object-cover" />
                ) : (
                  <span className="flex size-full items-center justify-center text-muted">
                    <UserRound className="size-10" />
                  </span>
                )}
              </div>
              <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={(e) => e.target.files?.[0] && void uploadAvatar(e.target.files[0])} />
              <Button variant="secondary" size="sm" loading={uploading} onClick={() => fileRef.current?.click()}>
                <Camera className="size-3.5" />
                {t.profile.changeAvatar}
              </Button>
            </div>
            <div className="grid flex-1 gap-4">
              <Field label={t.profile.displayName} htmlFor="p-name">
                <Input id="p-name" value={displayName} onChange={(e) => setDisplayName(e.target.value)} maxLength={60} />
              </Field>
              <Field label={t.profile.email} htmlFor="p-email">
                <Input id="p-email" value={me.email ?? "—"} disabled readOnly />
              </Field>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label={t.profile.language} htmlFor="p-lang">
                  <Select id="p-lang" value={locale} onChange={(e) => void setLocale(e.target.value as Locale)}>
                    {LOCALES.map((l) => (
                      <option key={l} value={l}>
                        {LOCALE_LABELS[l].name}
                      </option>
                    ))}
                  </Select>
                </Field>
                <Field label={t.profile.timezone} htmlFor="p-tz">
                  <Select id="p-tz" value={timezone} onChange={(e) => setTimezone(e.target.value)}>
                    {tzOptions.map((tz) => (
                      <option key={tz} value={tz}>
                        {tz.replace(/_/g, " ")}
                      </option>
                    ))}
                  </Select>
                </Field>
              </div>
              <div>
                <Button onClick={saveAccount} loading={savingAccount}>
                  {t.common.save}
                </Button>
              </div>
            </div>
          </div>
        </Card>

        <Card title={t.profile.favoriteSports}>
          <div className="flex flex-wrap gap-2">
            {sports.map((s) => {
              const on = followedSports.has(s.id);
              return (
                <button
                  key={s.id}
                  onClick={() => void toggleSport(s)}
                  aria-pressed={on}
                  className={cn("inline-flex h-9 items-center gap-2 rounded-full border px-3.5 text-sm font-semibold transition-colors", on ? "border-accent bg-accent/15 text-white" : "border-line text-fg/75 hover:border-line-strong")}
                >
                  <SportIcon icon={s.icon} className="size-4" />
                  {s.name}
                </button>
              );
            })}
          </div>
        </Card>

        {[
          { title: t.profile.favoriteTeams, items: teams },
          { title: t.profile.favoriteAthletes, items: athletes },
          { title: t.search.competitions, items: competitions },
        ].map((group) => (
          <Card
            key={group.title}
            title={group.title}
            action={
              <Link href="/search" className="text-sm font-semibold text-accent-300 hover:text-accent-400">
                {t.profile.searchToAdd}
              </Link>
            }
          >
            {group.items.length ? (
              <ul className="grid gap-2 sm:grid-cols-2">
                {group.items.map((f) => (
                  <li key={f.id} className="flex items-center justify-between gap-3 rounded-[var(--radius-md)] bg-white/[0.03] px-3 py-2.5">
                    <span className="truncate text-sm font-semibold">{f.label}</span>
                    <button onClick={() => void removeFavorite(f)} className="text-muted hover:text-danger" aria-label={`${t.common.delete} ${f.label}`}>
                      <Trash2 className="size-4" />
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted">{t.profile.noFavorites}</p>
            )}
          </Card>
        ))}

        <Card title={t.profile.savedEvents}>{savedEvents.length ? <EventGrid events={savedEvents} className="lg:grid-cols-2 xl:grid-cols-3" /> : <p className="text-sm text-muted">{t.profile.noSaved}</p>}</Card>
      </div>

      <div className="space-y-6">
        <Card title={t.profile.telegram}>
          {me.telegramId ? (
            <p className="flex items-center gap-2 text-sm">
              <Send className="size-4 text-accent-300" />
              {t.profile.telegramConnected} <span className="font-semibold text-white">{me.telegramUsername ? `@${me.telegramUsername}` : me.telegramId}</span>
            </p>
          ) : telegramConfigured ? (
            <div className="space-y-3">
              <p className="text-sm text-muted">{t.profile.telegramNotConnected}</p>
              <p className="text-xs leading-relaxed text-subtle">{t.profile.connectTelegramHint}</p>
              <Button onClick={connectTelegram} loading={linking}>
                <Send className="size-4" />
                {t.profile.connectTelegram}
              </Button>
              {linkUrl ? (
                <a href={linkUrl} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1.5 break-all text-xs text-accent-300">
                  <ExternalLink className="size-3.5 shrink-0" />
                  {linkUrl}
                </a>
              ) : null}
            </div>
          ) : (
            <p className="text-sm text-muted">{t.profile.telegramUnavailable}</p>
          )}
        </Card>

        <Card title={t.profile.notifications}>
          <div className="space-y-4">
            <Switch checked={prefs.notifyNewEvents} onChange={(v) => void updatePref({ notifyNewEvents: v })} label={t.profile.notifyNewEvents} />
            <Switch checked={prefs.notifyStartingSoon} onChange={(v) => void updatePref({ notifyStartingSoon: v })} label={t.profile.notifyStartingSoon} />
            <Switch checked={prefs.notifyLive} onChange={(v) => void updatePref({ notifyLive: v })} label={t.profile.notifyLive} />
            <Switch checked={prefs.notifyStatusChange} onChange={(v) => void updatePref({ notifyStatusChange: v })} label={t.profile.notifyStatusChange} />
            <Switch checked={prefs.notifyAnnouncements} onChange={(v) => void updatePref({ notifyAnnouncements: v })} label={t.profile.notifyAnnouncements} />
            <Switch checked={prefs.telegramEnabled} onChange={(v) => void updatePref({ telegramEnabled: v })} label={t.profile.telegramDelivery} disabled={!me.telegramId} />
            <Field label={t.profile.startingSoonMinutes} htmlFor="p-soon">
              <Select id="p-soon" value={String(prefs.startingSoonMinutes)} onChange={(e) => void updatePref({ startingSoonMinutes: Number(e.target.value) })}>
                {[5, 10, 15, 30, 60, 120].map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </Select>
            </Field>
          </div>
        </Card>

        <Card
          id="inbox"
          title={`${t.profile.inbox}${unread ? ` · ${unread}` : ""}`}
          action={
            unread ? (
              <button onClick={markAllRead} className="inline-flex items-center gap-1 text-xs font-semibold text-accent-300 hover:text-accent-400">
                <CheckCheck className="size-3.5" />
                {t.profile.markAllRead}
              </button>
            ) : undefined
          }
        >
          {inbox.length ? (
            <ul className="-mx-2 max-h-[480px] space-y-1 overflow-y-auto">
              {inbox.map((n) => (
                <li key={n.id}>
                  <button onClick={() => void openNotification(n)} className="flex w-full items-start gap-3 rounded-[var(--radius-md)] px-2 py-2.5 text-left hover:bg-white/[0.04]">
                    <span className={cn("mt-1.5 size-2 shrink-0 rounded-full", n.readAt ? "bg-transparent" : "bg-accent")} />
                    <span className="min-w-0">
                      <span className={cn("block text-sm", n.readAt ? "text-fg/70" : "font-semibold text-white")}>{n.title}</span>
                      <span className="block text-xs text-muted">{n.body}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState icon={<Bell className="size-5" />} title={t.profile.inboxEmpty} className="py-8" />
          )}
        </Card>
      </div>
    </div>
  );
}
