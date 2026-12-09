import { SiteHeader } from "@/components/layout/site-header";
import { SiteFooter } from "@/components/layout/site-footer";
import { getI18n } from "@/server/i18n";
import { listCategories } from "@/server/services/categories";
import { siteSettings } from "@/server/services/content";
import { env } from "@/server/env";

export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const { locale, t } = await getI18n();
  const [sports, settings] = await Promise.all([listCategories(locale), siteSettings()]);
  const botUsername = env().TELEGRAM_BOT_USERNAME || undefined;
  return (
    <div className="flex min-h-dvh flex-col">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[200] focus:rounded-md focus:bg-accent focus:px-4 focus:py-2 focus:text-white">
        Skip to content
      </a>
      <SiteHeader sports={sports} />
      <main id="main" className="flex-1">
        {children}
      </main>
      <SiteFooter t={t} sports={sports} footerLinks={settings.footerLinks} socialLinks={settings.socialLinks} contactEmail={settings.contactEmail} botUsername={botUsername} />
    </div>
  );
}
