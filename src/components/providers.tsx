"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { CircleCheck, CircleX, Info, X } from "lucide-react";
import { getDictionary, LOCALE_COOKIE, type Dictionary, type Locale } from "@/lib/i18n";
import type { MeDTO } from "@/lib/types";
import { api } from "@/lib/api-client";

// ───────────────────────── i18n ─────────────────────────

type I18nCtx = { locale: Locale; t: Dictionary; timezone: string; setLocale: (l: Locale) => Promise<void> };
const I18nContext = createContext<I18nCtx | null>(null);

export function useI18n() {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error("useI18n outside provider");
  return ctx;
}

// ───────────────────────── session ─────────────────────────

type SessionCtx = {
  user: MeDTO | null;
  setUser: (u: MeDTO | null) => void;
  refresh: () => Promise<void>;
  favoriteEvents: Set<string>;
  reminders: Set<string>;
  toggleFavoriteEvent: (eventId: string) => Promise<boolean>;
  toggleReminder: (eventId: string) => Promise<boolean>;
};
const SessionContext = createContext<SessionCtx | null>(null);

export function useSession() {
  const ctx = useContext(SessionContext);
  if (!ctx) throw new Error("useSession outside provider");
  return ctx;
}

// ───────────────────────── toasts ─────────────────────────

type Toast = { id: number; kind: "success" | "error" | "info"; message: string };
const ToastContext = createContext<(kind: Toast["kind"], message: string) => void>(() => {});
export const useToast = () => useContext(ToastContext);

function Toasts({ items, dismiss }: { items: Toast[]; dismiss: (id: number) => void }) {
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-20 z-[100] flex flex-col items-center gap-2 px-4 md:bottom-6" aria-live="polite">
      <AnimatePresence>
        {items.map((t) => (
          <motion.div
            key={t.id}
            initial={{ opacity: 0, y: 12, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8 }}
            transition={{ duration: 0.18 }}
            className="pointer-events-auto flex max-w-md items-center gap-3 rounded-[var(--radius-md)] bg-ink-750 px-4 py-3 text-sm shadow-[var(--shadow-pop)]"
            role="status"
          >
            {t.kind === "success" ? <CircleCheck className="size-4 shrink-0 text-success" /> : t.kind === "error" ? <CircleX className="size-4 shrink-0 text-danger" /> : <Info className="size-4 shrink-0 text-accent-400" />}
            <span className="flex-1">{t.message}</span>
            <button onClick={() => dismiss(t.id)} className="text-muted hover:text-fg" aria-label="Dismiss">
              <X className="size-4" />
            </button>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}

// ───────────────────────── root provider ─────────────────────────

export function AppProviders({
  children,
  locale: initialLocale,
  timezone,
  user: initialUser,
}: {
  children: ReactNode;
  locale: Locale;
  timezone: string;
  user: MeDTO | null;
}) {
  const router = useRouter();
  const [locale, setLocaleState] = useState<Locale>(initialLocale);
  const [user, setUser] = useState<MeDTO | null>(initialUser);
  const [favoriteEvents, setFavoriteEvents] = useState<Set<string>>(new Set());
  const [reminders, setReminders] = useState<Set<string>>(new Set());
  const [toasts, setToasts] = useState<Toast[]>([]);
  const toastId = useRef(0);

  useEffect(() => setLocaleState(initialLocale), [initialLocale]);
  useEffect(() => setUser(initialUser), [initialUser]);

  const toast = useCallback((kind: Toast["kind"], message: string) => {
    const id = ++toastId.current;
    setToasts((ts) => [...ts.slice(-2), { id, kind, message }]);
    setTimeout(() => setToasts((ts) => ts.filter((t) => t.id !== id)), 3500);
  }, []);

  // Detect the viewer's time zone once and let the server render in it.
  useEffect(() => {
    try {
      const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
      if (tz && tz !== timezone && !document.cookie.includes("achi_tz=")) {
        document.cookie = `achi_tz=${encodeURIComponent(tz)}; path=/; max-age=31536000; samesite=lax`;
        router.refresh();
      }
    } catch {
      /* ignore */
    }
  }, [timezone, router]);

  const loadUserState = useCallback(async () => {
    if (!user) {
      setFavoriteEvents(new Set());
      setReminders(new Set());
      return;
    }
    try {
      const [favs, subs] = await Promise.all([
        api<{ targetType: string; targetId: string }[]>("/api/favorites"),
        api<{ targetType: string; targetId: string }[]>("/api/notifications/subscribe"),
      ]);
      setFavoriteEvents(new Set(favs.data.filter((f) => f.targetType === "EVENT").map((f) => f.targetId)));
      setReminders(new Set(subs.data.filter((s) => s.targetType === "EVENT").map((s) => s.targetId)));
    } catch {
      /* not fatal */
    }
  }, [user]);

  useEffect(() => {
    void loadUserState();
  }, [loadUserState]);

  const refresh = useCallback(async () => {
    const r = await api<{ user: MeDTO | null }>("/api/auth/me");
    setUser(r.data.user);
  }, []);

  const setLocale = useCallback(
    async (l: Locale) => {
      document.cookie = `${LOCALE_COOKIE}=${l}; path=/; max-age=31536000; samesite=lax`;
      setLocaleState(l);
      if (user) await api("/api/auth/me", { method: "PATCH", json: { locale: l } }).catch(() => {});
      router.refresh();
    },
    [router, user],
  );

  const toggleFavoriteEvent = useCallback(
    async (eventId: string) => {
      const has = favoriteEvents.has(eventId);
      const next = new Set(favoriteEvents);
      if (has) {
        next.delete(eventId);
        await api(`/api/favorites/${eventId}?targetType=EVENT`, { method: "DELETE" });
      } else {
        next.add(eventId);
        await api("/api/favorites", { method: "POST", json: { targetType: "EVENT", targetId: eventId } });
      }
      setFavoriteEvents(next);
      return !has;
    },
    [favoriteEvents],
  );

  const toggleReminder = useCallback(
    async (eventId: string) => {
      const has = reminders.has(eventId);
      await api("/api/notifications/subscribe", { method: has ? "DELETE" : "POST", json: { targetType: "EVENT", targetId: eventId } });
      const next = new Set(reminders);
      if (has) next.delete(eventId);
      else next.add(eventId);
      setReminders(next);
      return !has;
    },
    [reminders],
  );

  const i18n = useMemo<I18nCtx>(() => ({ locale, t: getDictionary(locale), timezone, setLocale }), [locale, timezone, setLocale]);
  const session = useMemo<SessionCtx>(
    () => ({ user, setUser, refresh, favoriteEvents, reminders, toggleFavoriteEvent, toggleReminder }),
    [user, refresh, favoriteEvents, reminders, toggleFavoriteEvent, toggleReminder],
  );

  return (
    <I18nContext.Provider value={i18n}>
      <SessionContext.Provider value={session}>
        <ToastContext.Provider value={toast}>
          {children}
          <Toasts items={toasts} dismiss={(id) => setToasts((ts) => ts.filter((t) => t.id !== id))} />
        </ToastContext.Provider>
      </SessionContext.Provider>
    </I18nContext.Provider>
  );
}
