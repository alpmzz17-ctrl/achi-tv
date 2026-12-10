"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { Bell, ChevronDown, Globe, LayoutDashboard, LogOut, Menu, Search, UserRound, X } from "lucide-react";
import { BrandMark } from "@/components/brand";
import { useI18n, useSession } from "@/components/providers";
import { Dropdown, MenuItem } from "@/components/ui/overlay";
import { buttonClass } from "@/components/ui/button";
import { SportIcon } from "@/components/sport-icon";
import { LOCALES, LOCALE_LABELS } from "@/lib/i18n/config";
import { api } from "@/lib/api-client";
import { cn } from "@/lib/cn";
import type { SportDTO } from "@/lib/types";

const PRIMARY_SPORTS = ["football", "ufc", "tennis"];

export function LanguageSelector({ className }: { className?: string }) {
  const { locale, setLocale, t } = useI18n();
  return (
    <Dropdown
      label={t.nav.language}
      trigger={({ toggle, open }) => (
        <button onClick={toggle} aria-expanded={open} aria-label={t.nav.language} className={cn("inline-flex h-9 items-center gap-1.5 rounded-[var(--radius-md)] px-2.5 text-xs font-bold text-muted hover:bg-white/5 hover:text-fg", className)}>
          <Globe className="size-4" />
          {LOCALE_LABELS[locale].short}
        </button>
      )}
    >
      {(close) =>
        LOCALES.map((l) => (
          <MenuItem
            key={l}
            active={l === locale}
            onClick={() => {
              close();
              void setLocale(l);
            }}
          >
            <span className="w-7 text-xs font-bold text-muted">{LOCALE_LABELS[l].short}</span>
            {LOCALE_LABELS[l].name}
          </MenuItem>
        ))
      }
    </Dropdown>
  );
}

function UserMenu() {
  const { user, setUser } = useSession();
  const { t } = useI18n();
  const router = useRouter();
  if (!user)
    return (
      <Link href="/login" className={buttonClass("primary", "sm", "h-9 px-4")}>
        {t.nav.signIn}
      </Link>
    );
  const isStaff = user.permissions.includes("admin:access") || user.permissions.includes("*");
  return (
    <Dropdown
      label={t.nav.profile}
      trigger={({ toggle, open }) => (
        <button onClick={toggle} aria-expanded={open} className="flex h-9 items-center gap-2 rounded-full border border-line bg-ink-800 pl-1 pr-2.5 text-sm hover:border-line-strong" aria-label={t.nav.profile}>
          {user.avatarUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={user.avatarUrl} alt="" className="size-7 rounded-full object-cover" />
          ) : (
            <span className="flex size-7 items-center justify-center rounded-full bg-accent/20 text-xs font-bold text-accent-300">{user.displayName.slice(0, 1).toUpperCase()}</span>
          )}
          <span className="hidden max-w-28 truncate lg:inline">{user.displayName}</span>
          <ChevronDown className="size-3.5 text-muted" />
        </button>
      )}
    >
      {(close) => (
        <>
          <MenuItem href="/profile" onClick={close}>
            <UserRound className="size-4" />
            {t.nav.profile}
          </MenuItem>
          {isStaff ? (
            <MenuItem href="/admin" onClick={close}>
              <LayoutDashboard className="size-4" />
              {t.nav.admin}
            </MenuItem>
          ) : null}
          <div className="my-1 h-px bg-line" />
          <MenuItem
            danger
            onClick={async () => {
              close();
              await api("/api/auth/logout", { method: "POST" }).catch(() => {});
              setUser(null);
              router.refresh();
            }}
          >
            <LogOut className="size-4" />
            {t.nav.signOut}
          </MenuItem>
        </>
      )}
    </Dropdown>
  );
}

function NotificationBell() {
  const { user } = useSession();
  const { t } = useI18n();
  const [unread, setUnread] = useState(0);
  useEffect(() => {
    if (!user) return;
    api<unknown[]>("/api/notifications?pageSize=1")
      .then((r) => setUnread(Number(r.meta?.unread ?? 0)))
      .catch(() => {});
  }, [user]);
  if (!user) return null;
  return (
    <Link href="/profile#inbox" className="relative flex size-9 items-center justify-center rounded-[var(--radius-md)] text-muted hover:bg-white/5 hover:text-fg" aria-label={t.nav.notifications}>
      <Bell className="size-[18px]" />
      {unread > 0 ? <span className="absolute right-1 top-1 flex min-w-4 items-center justify-center rounded-full bg-live px-1 text-[10px] font-bold text-white">{unread > 9 ? "9+" : unread}</span> : null}
    </Link>
  );
}

export function SiteHeader({ sports }: { sports: SportDTO[] }) {
  const { t } = useI18n();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const others = sports.filter((s) => !PRIMARY_SPORTS.includes(s.slug));
  const links = [
    { href: "/", label: t.nav.home },
    { href: "/live", label: t.nav.live, live: true },
    { href: "/channels", label: t.nav.channels },
    { href: "/schedule", label: t.nav.schedule },
    { href: "/sport/football", label: t.nav.football },
    { href: "/sport/ufc", label: t.nav.ufc },
    { href: "/sport/tennis", label: t.nav.tennis },
  ];
  const isActive = (href: string) => (href === "/" ? pathname === "/" : pathname.startsWith(href));

  return (
    <header className={cn("sticky top-0 z-50 border-b transition-colors", scrolled ? "border-line bg-ink-950/85 backdrop-blur-xl" : "border-transparent bg-ink-950/40 backdrop-blur")}>
      <div className="container-page flex h-16 items-center gap-4">
        <BrandMark size="md" />
        <nav className="ml-4 hidden items-center gap-0.5 lg:flex" aria-label="Main">
          {links.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              aria-current={isActive(l.href) ? "page" : undefined}
              className={cn("relative inline-flex h-9 items-center gap-1.5 rounded-[var(--radius-md)] px-3 text-sm font-semibold transition-colors", isActive(l.href) ? "text-white" : "text-muted hover:text-fg")}
            >
              {l.live ? <span className="size-1.5 animate-live-pulse rounded-full bg-live" /> : null}
              {l.label}
              {isActive(l.href) ? <motion.span layoutId="nav-underline" className="absolute inset-x-3 -bottom-[13px] h-0.5 rounded-full bg-accent" /> : null}
            </Link>
          ))}
          {others.length ? (
            <Dropdown
              align="left"
              label={t.nav.otherSports}
              trigger={({ toggle, open: o }) => (
                <button onClick={toggle} aria-expanded={o} className="inline-flex h-9 items-center gap-1 rounded-[var(--radius-md)] px-3 text-sm font-semibold text-muted hover:text-fg">
                  {t.nav.otherSports}
                  <ChevronDown className="size-3.5" />
                </button>
              )}
            >
              {(close) =>
                others.map((s) => (
                  <MenuItem key={s.slug} href={`/sport/${s.slug}`} onClick={close}>
                    <SportIcon icon={s.icon} className="size-4 text-muted" />
                    {s.name}
                    {s.liveCount ? <span className="ml-auto size-1.5 rounded-full bg-live" /> : null}
                  </MenuItem>
                ))
              }
            </Dropdown>
          ) : null}
        </nav>

        <div className="ml-auto flex items-center gap-1">
          <Link href="/search" className="flex size-9 items-center justify-center rounded-[var(--radius-md)] text-muted hover:bg-white/5 hover:text-fg" aria-label={t.nav.search}>
            <Search className="size-[18px]" />
          </Link>
          <NotificationBell />
          <LanguageSelector className="hidden sm:inline-flex" />
          <div className="hidden sm:block">
            <UserMenu />
          </div>
          <button onClick={() => setOpen((o) => !o)} className="flex size-9 items-center justify-center rounded-[var(--radius-md)] text-fg hover:bg-white/5 lg:hidden" aria-expanded={open} aria-label={open ? t.nav.close : t.nav.menu}>
            {open ? <X className="size-5" /> : <Menu className="size-5" />}
          </button>
        </div>
      </div>

      <AnimatePresence>
        {open ? (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden border-t border-line bg-ink-950 lg:hidden">
            <nav className="container-page grid gap-1 py-4" aria-label="Mobile">
              {links.map((l) => (
                <Link key={l.href} href={l.href} className={cn("flex items-center gap-2 rounded-[var(--radius-md)] px-3 py-2.5 font-semibold", isActive(l.href) ? "bg-white/5 text-white" : "text-fg/80")}>
                  {l.live ? <span className="size-1.5 rounded-full bg-live" /> : null}
                  {l.label}
                </Link>
              ))}
              <p className="eyebrow mt-3 px-3">{t.nav.otherSports}</p>
              <div className="grid grid-cols-2 gap-1">
                {others.map((s) => (
                  <Link key={s.slug} href={`/sport/${s.slug}`} className="flex items-center gap-2 rounded-[var(--radius-md)] px-3 py-2 text-sm text-fg/80">
                    <SportIcon icon={s.icon} className="size-4 text-muted" />
                    {s.name}
                  </Link>
                ))}
              </div>
              <div className="mt-3 flex items-center justify-between border-t border-line px-1 pt-4">
                <LanguageSelector />
                <UserMenu />
              </div>
            </nav>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </header>
  );
}
