import type { Metadata, Viewport } from "next";
import Script from "next/script";
import { TgShell } from "@/components/tg/tg-shell";
import { env } from "@/server/env";

export const metadata: Metadata = { title: { absolute: "ACHİ TV" }, robots: { index: false } };
export const viewport: Viewport = { width: "device-width", initialScale: 1, maximumScale: 1, userScalable: false, viewportFit: "cover", themeColor: "#04060b" };

export default function TgLayout({ children }: { children: React.ReactNode }) {
  const e = env();
  return (
    <>
      <Script src="https://telegram.org/js/telegram-web-app.js" strategy="afterInteractive" />
      <TgShell botUsername={e.TELEGRAM_BOT_TOKEN ? e.TELEGRAM_BOT_USERNAME : undefined}>{children}</TgShell>
    </>
  );
}
