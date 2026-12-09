/** Minimal typing of the Telegram Mini Apps SDK (https://core.telegram.org/bots/webapps). */
export type TelegramWebApp = {
  initData: string;
  initDataUnsafe: { start_param?: string; user?: { id: number; language_code?: string } };
  version: string;
  platform: string;
  colorScheme: "light" | "dark";
  themeParams: Record<string, string | undefined>;
  isExpanded: boolean;
  viewportHeight: number;
  ready: () => void;
  expand: () => void;
  close: () => void;
  isVersionAtLeast: (v: string) => boolean;
  setHeaderColor: (color: string) => void;
  setBackgroundColor: (color: string) => void;
  setBottomBarColor?: (color: string) => void;
  openLink: (url: string, options?: { try_instant_view?: boolean }) => void;
  openTelegramLink: (url: string) => void;
  onEvent: (event: string, cb: () => void) => void;
  offEvent: (event: string, cb: () => void) => void;
  BackButton: { show: () => void; hide: () => void; onClick: (cb: () => void) => void; offClick: (cb: () => void) => void };
  HapticFeedback?: { impactOccurred: (style: "light" | "medium" | "heavy" | "rigid" | "soft") => void; selectionChanged: () => void };
  disableVerticalSwipes?: () => void;
};

declare global {
  interface Window {
    Telegram?: { WebApp?: TelegramWebApp };
  }
}

export function getWebApp(): TelegramWebApp | null {
  if (typeof window === "undefined") return null;
  const app = window.Telegram?.WebApp;
  // The SDK exists in a normal browser too, but initData is only set inside Telegram.
  return app && app.initData ? app : null;
}

/** Waits briefly for the SDK script (loaded afterInteractive). */
export function waitForWebApp(timeoutMs = 2500): Promise<TelegramWebApp | null> {
  return new Promise((resolve) => {
    const start = Date.now();
    const tick = () => {
      if (window.Telegram?.WebApp) return resolve(getWebApp());
      if (Date.now() - start > timeoutMs) return resolve(null);
      setTimeout(tick, 50);
    };
    tick();
  });
}

/** Maps a Mini App start_param to an in-app route. Formats: event_<slug>, sport_<slug>, live, schedule. */
export function routeForStartParam(param: string | null | undefined): string | null {
  if (!param) return null;
  const m = /^(event|sport)_([a-z0-9-]{1,120})$/.exec(param);
  if (m) return m[1] === "event" ? `/tg/events/${m[2]}` : `/tg/sport/${m[2]}`;
  if (param === "live") return "/tg/live";
  if (param === "schedule") return "/tg/schedule";
  return null;
}
