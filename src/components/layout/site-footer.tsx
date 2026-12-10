import Link from "next/link";
import { ExternalLink, Mail, Send } from "lucide-react";
import { BrandMark } from "@/components/brand";
import type { Dictionary } from "@/lib/i18n";
import type { FooterLink, SocialLink } from "@/server/services/settings";
import type { SportDTO } from "@/lib/types";

const SOCIAL_LABEL: Record<SocialLink["network"], string> = { telegram: "Telegram", instagram: "Instagram", youtube: "YouTube", x: "X", facebook: "Facebook", tiktok: "TikTok" };

export function SiteFooter({ t, sports, footerLinks, socialLinks, contactEmail, botUsername }: { t: Dictionary; sports: SportDTO[]; footerLinks: FooterLink[]; socialLinks: SocialLink[]; contactEmail: string; botUsername?: string }) {
  const year = new Date().getFullYear();
  return (
    <footer className="mt-24 border-t border-line bg-ink-950">
      <div className="container-page grid gap-10 py-14 md:grid-cols-[1.4fr_1fr_1fr_1fr]">
        <div>
          <BrandMark size="lg" />
          <p className="mt-4 max-w-xs text-sm leading-relaxed text-muted">{t.meta.tagline}</p>
          <p className="mt-3 max-w-xs text-xs leading-relaxed text-subtle">{t.footer.licensed}</p>
          <div className="mt-5 flex flex-wrap gap-2">
            {botUsername ? (
              <a href={`https://t.me/${botUsername}`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 rounded-full border border-line px-3 py-1.5 text-xs font-semibold text-fg/85 hover:border-accent-400">
                <Send className="size-3.5" />
                @{botUsername}
              </a>
            ) : null}
            {socialLinks.map((s) => (
              <a key={s.url} href={s.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 rounded-full border border-line px-3 py-1.5 text-xs font-semibold text-fg/85 hover:border-accent-400">
                {SOCIAL_LABEL[s.network]}
                <ExternalLink className="size-3" />
              </a>
            ))}
          </div>
        </div>
        <div>
          <p className="eyebrow mb-4">{t.home.categories}</p>
          <ul className="space-y-2.5 text-sm">
            {sports.slice(0, 8).map((s) => (
              <li key={s.slug}>
                <Link href={`/sport/${s.slug}`} className="text-fg/75 hover:text-white">
                  {s.name}
                </Link>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <p className="eyebrow mb-4">ACHİ TV</p>
          <ul className="space-y-2.5 text-sm">
            <li><Link href="/live" className="text-fg/75 hover:text-white">{t.nav.live}</Link></li>
              <li><Link href="/channels" className="text-fg/75 hover:text-white">{t.nav.channels}</Link></li>
            <li><Link href="/schedule" className="text-fg/75 hover:text-white">{t.nav.schedule}</Link></li>
            <li><Link href="/pages/about" className="text-fg/75 hover:text-white">{t.footer.about}</Link></li>
            <li><Link href="/pages/contact" className="text-fg/75 hover:text-white">{t.footer.contact}</Link></li>
            <li><Link href="/pages/providers" className="text-fg/75 hover:text-white">{t.footer.providers}</Link></li>
            {footerLinks.map((l) => (
              <li key={l.url}>
                <a href={l.url} className="text-fg/75 hover:text-white">{l.label}</a>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <p className="eyebrow mb-4">Legal</p>
          <ul className="space-y-2.5 text-sm">
            <li><Link href="/pages/terms" className="text-fg/75 hover:text-white">{t.footer.terms}</Link></li>
            <li><Link href="/pages/privacy" className="text-fg/75 hover:text-white">{t.footer.privacy}</Link></li>
            <li><Link href="/pages/copyright" className="text-fg/75 hover:text-white">{t.footer.copyright}</Link></li>
            <li><Link href="/takedown" className="text-fg/75 hover:text-white">{t.footer.takedown}</Link></li>
            <li><Link href="/credits" className="text-fg/75 hover:text-white">{t.footer.credits}</Link></li>
            <li><Link href="/api-docs" className="text-fg/75 hover:text-white">{t.footer.apiDocs}</Link></li>
          </ul>
          {contactEmail ? (
            <a href={`mailto:${contactEmail}`} className="mt-5 inline-flex items-center gap-2 text-sm text-fg/75 hover:text-white">
              <Mail className="size-4" />
              {contactEmail}
            </a>
          ) : null}
        </div>
      </div>
      <div className="border-t border-line">
        <div className="container-page flex flex-col gap-2 py-6 text-xs text-subtle sm:flex-row sm:items-center sm:justify-between">
          <p>© {year} ACHİ TV. {t.footer.rights}</p>
          <p>{t.footer.licensed}</p>
        </div>
      </div>
    </footer>
  );
}
