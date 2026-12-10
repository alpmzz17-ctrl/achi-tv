"use client";

import { createContext, useContext, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { CalendarDays, Heart, House, Radio, Send, Tv, UserRound } from "lucide-react";
import { useI18n, useSession } from "@/components/providers";
import { BrandMark } from "@/components/brand";
import { Spinner } from "@/components/ui/feedback";
import { api, setBearerToken } from "@/lib/api-client";
import { cn } from "@/lib/cn";
import type { MeDTO } from "@/lib/types";
import { routeForStartParam, waitForWebApp, type TelegramWebApp } from "./telegram";

type TgState = { app: TelegramWebApp | null; mode: "loading" | "telegram" | "browser"; authError: string | null };
const TgContext = createContext<TgState>({ app: null, mode: "loading", authError: null });
export const useTelegram = () => useContext(TgContext);

const BRAND_BG = "#04060b";

/**
 * Mini App shell. Inside Telegram it signs the user in with initData (verified server-side),
 * keeps the session as a Bearer token (Telegram Web runs the app in a third-party iframe where
 * cookies may be blocked), wires the native BackButton, syncs Telegram's chrome colours and honours
 * safe-area insets. Outside Telegram it runs in browser mode with the normal cookie session.
 */
export function TgShell({ children, botUsername }: { children: React.ReactNode; botUsername?: string }) {
  const { t } = useI18n();
  const { setUser, refresh } = useSession();
  const router = useRouter();
  const pathname = usePathname();
  const [state, setState] = useState<TgState>({ app: null, mode: "loading", authError: null });
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    void (async () => {
      const app = await waitForWebApp();
      if (!app) {
        setState({ app: null, mode: "browser", authError: null });
        return;
      }
      app.ready();
      app.expand();
      app.disableVerticalSwipes?.();
      try {
        app.setHeaderColor(BRAND_BG);
        app.setBackgroundColor(BRAND_BG);
        app.setBottomBarColor?.(BRAND_BG);
      } catch {
        /* older clients */
      }
      document.documentElement.dataset.tgPlatform = app.platform;
      try {
        const r = await api<{ user: MeDTO | null; token: string; startParam: string | null }>("/api/auth/telegram", { method: "POST", json: { initData: app.initData } });
        setBearerToken(r.data.token);
        setUser(r.data.user);
        setState({ app, mode: "telegram", authError: null });
        const target = routeForStartParam(r.data.startParam ?? app.initDataUnsafe.start_param);
        if (target && pathname === "/tg") router.replace(target);
        else router.refresh();
      } catch (err) {
        setState({ app, mode: "telegram", authError: err instanceof Error ? err.message : t.tg.authFailed });
        void refresh().catch(() => {});
      }
    })();
  }, [pathname, refresh, router, setUser, t.tg.authFailed]);

  // Native BackButton on nested screens.
  useEffect(() => {
    const app = state.app;
    if (!app) return;
    const root = ["/tg", "/tg/live", "/tg/channels", "/tg/schedule", "/tg/favorites", "/tg/profile"].includes(pathname);
    const onBack = () => router.back();
    if (root) app.BackButton.hide();
    else {
      app.BackButton.show();
      app.BackButton.onClick(onBack);
    }
    return () => app.BackButton.offClick(onBack);
  }, [state.app, pathname, router]);

  const nav = [
    { href: "/tg", label: t.tg.home, icon: House },
    { href: "/tg/live", label: t.tg.live, icon: Radio },
    { href: "/tg/channels", label: t.tg.channels, icon: Tv },
    { href: "/tg/schedule", label: t.tg.schedule, icon: CalendarDays },
    { href: "/tg/favorites", label: t.tg.favorites, icon: Heart },
    { href: "/tg/profile", label: t.tg.profile, icon: UserRound },
  ];
  const active = (href: string) => (href === "/tg" ? pathname === "/tg" : pathname.startsWith(href));

  return (
    <TgContext.Provider value={state}>
      <div className="flex min-h-[var(--tg-viewport-stable-height,100dvh)] flex-col" style={{ paddingTop: "var(--tg-content-safe-area-inset-top, 0px)" }}>
        {state.mode === "browser" ? (
          <div className="flex items-center justify-between gap-3 border-b border-line bg-ink-900 px-4 py-2.5 text-xs text-muted">
            <span>{t.tg.openInTelegram}</span>
            {botUsername ? (
              <a href={`https://t.me/${botUsername}`} className="inline-flex shrink-0 items-center gap-1 font-semibold text-accent-300">
                <Send className="size-3.5" />@{botUsername}
              </a>
            ) : null}
          </div>
        ) : null}
        {state.authError ? <div className="border-b border-danger/30 bg-danger/10 px-4 py-2 text-xs text-danger">{t.tg.authFailed}</div> : null}
        <header className="flex h-14 items-center justify-between px-4">
          <BrandMark href="/tg" size="md" />
          {state.mode === "loading" ? <Spinner label={t.tg.authenticating} /> : null}
        </header>
        <main className="flex-1 px-4 pb-28">{children}</main>
        <nav
          className="fixed inset-x-0 bottom-0 z-50 border-t border-line bg-ink-950/95 backdrop-blur-xl"
          style={{ paddingBottom: "max(var(--tg-safe-area-inset-bottom, 0px), env(safe-area-inset-bottom))" }}
          aria-label="Mini App"
        >
          <ul className="mx-auto grid max-w-lg grid-cols-6">
            {nav.map(({ href, label, icon: Icon }) => (
              <li key={href}>
                <Link
                  href={href}
                  aria-current={active(href) ? "page" : undefined}
                  onClick={() => state.app?.HapticFeedback?.selectionChanged()}
                  className={cn("flex flex-col items-center gap-1 py-2.5 text-[10px] font-semibold", active(href) ? "text-accent-300" : "text-muted")}
                >
                  <span className="relative">
                    <Icon className="size-5" />
                    {href === "/tg/live" ? <span className="absolute -right-1 -top-0.5 size-1.5 rounded-full bg-live" /> : null}
                  </span>
                  {label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </TgContext.Provider>
  );
}
