import type { Metadata, Viewport } from "next";
import { Archivo, Inter } from "next/font/google";
import { AppProviders } from "@/components/providers";
import { getI18n } from "@/server/i18n";
import { getCurrentUser } from "@/server/auth/current-user";
import { toMeDTO } from "@/server/services/users";
import "./globals.css";

const inter = Inter({ subsets: ["latin", "latin-ext", "cyrillic"], variable: "--font-inter", display: "swap" });
const archivo = Archivo({ subsets: ["latin", "latin-ext"], variable: "--font-archivo", display: "swap", weight: ["600", "700", "800", "900"] });

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  const base = process.env.APP_URL ?? "http://localhost:3000";
  return {
    metadataBase: new URL(base),
    title: { default: `ACHİ TV — ${t.meta.tagline}`, template: "%s · ACHİ TV" },
    description: t.meta.description,
    applicationName: "ACHİ TV",
    openGraph: { siteName: "ACHİ TV", type: "website", description: t.meta.description, images: [{ url: "/brand/achi-tv-logo-512.png", width: 512, height: 512, alt: "ACHİ TV" }] },
    twitter: { card: "summary_large_image" },
    // the original ACHİ TV logo, downscaled (public/brand)
    icons: {
      icon: [
        { url: "/brand/favicon-32.png", sizes: "32x32", type: "image/png" },
        { url: "/brand/favicon-48.png", sizes: "48x48", type: "image/png" },
        { url: "/brand/achi-tv-logo-192.png", sizes: "192x192", type: "image/png" },
      ],
      apple: [{ url: "/brand/apple-touch-icon.png", sizes: "180x180" }],
    },
  };
}

export const viewport: Viewport = {
  themeColor: "#04060b",
  colorScheme: "dark",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const [{ locale, timezone }, user] = await Promise.all([getI18n(), getCurrentUser()]);
  return (
    <html lang={locale} className={`${inter.variable} ${archivo.variable}`} suppressHydrationWarning>
      <body className="bg-ink-950 text-fg">
        <AppProviders locale={locale} timezone={timezone} user={user ? toMeDTO(user) : null}>
          {children}
        </AppProviders>
      </body>
    </html>
  );
}
