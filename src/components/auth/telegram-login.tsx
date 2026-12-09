"use client";

import { useEffect, useRef } from "react";

type WidgetUser = { id: number; first_name?: string; last_name?: string; username?: string; photo_url?: string; auth_date: number; hash: string };

declare global {
  interface Window {
    __achiTelegramAuth?: (user: WidgetUser) => void;
  }
}

/**
 * Official Telegram Login Widget. The bot's domain must be registered with @BotFather (/setdomain).
 * The signed payload is posted to /api/auth/telegram and verified on the server.
 */
export function TelegramLoginButton({ botUsername, onAuth }: { botUsername: string; onAuth: (widget: WidgetUser) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const cb = useRef(onAuth);
  cb.current = onAuth;

  useEffect(() => {
    const host = ref.current;
    if (!host) return;
    window.__achiTelegramAuth = (u) => cb.current(u);
    const s = document.createElement("script");
    s.src = "https://telegram.org/js/telegram-widget.js?22";
    s.async = true;
    s.setAttribute("data-telegram-login", botUsername);
    s.setAttribute("data-size", "large");
    s.setAttribute("data-radius", "10");
    s.setAttribute("data-request-access", "write");
    s.setAttribute("data-onauth", "__achiTelegramAuth(user)");
    host.appendChild(s);
    return () => {
      host.innerHTML = "";
      delete window.__achiTelegramAuth;
    };
  }, [botUsername]);

  return <div ref={ref} className="flex min-h-10 justify-center" />;
}
