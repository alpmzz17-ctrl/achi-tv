"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Activity, ArrowLeft, Bell, CalendarDays, DatabaseZap, FileText, Gauge, Images, LayoutGrid, Menu, Radio, Scale, Settings2, Shapes, Tv, Users, X } from "lucide-react";
import { BrandMark } from "@/components/brand";
import { AdminLanguageSelect, useAdminT } from "./admin-i18n";
import { cn } from "@/lib/cn";

type Item = { href: string; label: string; icon: React.ComponentType<{ className?: string }>; perm: string };

export function AdminShell({ permissions, userName, roleName, children }: { permissions: string[]; userName: string; roleName: string; children: React.ReactNode }) {
  // The admin has its own language (see AdminLanguageSelect), independent of the public site.
  const { t, at } = useAdminT();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const can = (p: string) => permissions.includes("*") || permissions.includes(p);

  const items: Item[] = [
    { href: "/admin", label: t.admin.dashboard, icon: Gauge, perm: "admin:access" },
    { href: "/admin/events", label: t.admin.events, icon: CalendarDays, perm: "events:read" },
    { href: "/admin/streams", label: t.admin.streams, icon: Radio, perm: "streams:read" },
    { href: "/admin/channels", label: at("Live channels"), icon: Tv, perm: "streams:read" },
    { href: "/admin/providers", label: at("Data feeds"), icon: DatabaseZap, perm: "providers:read" },
    { href: "/admin/categories", label: t.admin.categories, icon: LayoutGrid, perm: "catalog:write" },
    { href: "/admin/catalog", label: t.admin.catalog, icon: Shapes, perm: "catalog:write" },
    { href: "/admin/assets", label: at("Logos and images"), icon: Images, perm: "events:read" },
    { href: "/admin/users", label: t.admin.users, icon: Users, perm: "users:read" },
    { href: "/admin/notifications", label: t.admin.notifications, icon: Bell, perm: "notifications:send" },
    { href: "/admin/content", label: t.admin.content, icon: FileText, perm: "content:write" },
    { href: "/admin/takedowns", label: t.admin.takedowns, icon: Scale, perm: "takedown:manage" },
    { href: "/admin/activity", label: t.admin.activity, icon: Activity, perm: "audit:read" },
    { href: "/admin/settings", label: t.admin.settings, icon: Settings2, perm: "settings:write" },
  ].filter((i) => can(i.perm));

  const active = (href: string) => (href === "/admin" ? pathname === "/admin" : pathname.startsWith(href));

  const nav = (
    <nav className="space-y-0.5" aria-label={at("Admin")}>
      {items.map(({ href, label, icon: Icon }) => (
        <Link
          key={href}
          href={href}
          onClick={() => setOpen(false)}
          aria-current={active(href) ? "page" : undefined}
          className={cn("flex items-center gap-3 rounded-[var(--radius-md)] px-3 py-2 text-sm font-semibold transition-colors", active(href) ? "bg-accent/15 text-white" : "text-muted hover:bg-white/[0.04] hover:text-fg")}
        >
          <Icon className={cn("size-4", active(href) && "text-accent-300")} />
          {label}
        </Link>
      ))}
    </nav>
  );

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[240px_minmax(0,1fr)]">
      <aside className="sticky top-0 hidden h-dvh flex-col border-r border-line bg-ink-900 p-4 lg:flex">
        <div className="mb-6 flex items-center gap-2 px-1">
          <BrandMark href="/admin" size="md" />
          <span className="rounded bg-accent/15 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-accent-300">{t.admin.title}</span>
        </div>
        <div className="flex-1 overflow-y-auto">{nav}</div>
        <div className="mt-4 border-t border-line pt-4">
          <p className="truncate px-1 text-sm font-semibold text-white">{userName}</p>
          <p className="px-1 text-xs text-muted">{roleName}</p>
          <Link href="/" className="mt-3 flex items-center gap-2 px-1 text-xs font-semibold text-muted hover:text-fg">
            <ArrowLeft className="size-3.5" />
            {t.admin.backToSite}
          </Link>
          <AdminLanguageSelect className="mt-3 px-1" />
        </div>
      </aside>

      <div className="flex min-w-0 flex-col">
        <header className="sticky top-0 z-40 flex h-14 items-center justify-between border-b border-line bg-ink-950/90 px-4 backdrop-blur lg:hidden">
          <BrandMark href="/admin" />
          <button onClick={() => setOpen((o) => !o)} className="flex size-9 items-center justify-center rounded-md hover:bg-white/5" aria-label={t.nav.menu} aria-expanded={open}>
            {open ? <X className="size-5" /> : <Menu className="size-5" />}
          </button>
        </header>
        {open ? (
          <div className="border-b border-line bg-ink-900 p-3 lg:hidden">
            {nav}
            <AdminLanguageSelect className="mt-3 border-t border-line px-1 pt-3" />
          </div>
        ) : null}
        <main className="min-w-0 flex-1 p-4 md:p-8">{children}</main>
      </div>
    </div>
  );
}
