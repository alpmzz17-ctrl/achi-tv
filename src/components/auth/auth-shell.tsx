import { Bell, CalendarDays, ShieldCheck } from "lucide-react";
import { getI18n } from "@/server/i18n";

export async function AuthShell({ children }: { children: React.ReactNode }) {
  const { t } = await getI18n();
  const points = [
    { icon: <CalendarDays className="size-4" />, text: t.schedule.subtitle },
    { icon: <Bell className="size-4" />, text: t.profile.notifyStartingSoon },
    { icon: <ShieldCheck className="size-4" />, text: t.footer.licensed },
  ];
  return (
    <div className="container-page grid min-h-[calc(100dvh-4rem)] items-center gap-12 py-12 lg:grid-cols-2">
      <div className="flex justify-center lg:justify-start">{children}</div>
      <div className="relative hidden overflow-hidden rounded-[var(--radius-xl)] border border-line bg-ink-900 p-10 lg:block">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(70%_80%_at_100%_0%,rgb(47_123_255/0.28),transparent_60%)]" />
        <p className="eyebrow relative text-accent-300">ACHİ TV</p>
        <p className="relative mt-4 font-display text-4xl font-black leading-tight text-white">{t.meta.tagline}</p>
        <ul className="relative mt-10 space-y-4">
          {points.map((p, i) => (
            <li key={i} className="flex items-start gap-3 text-sm text-fg/80">
              <span className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full bg-accent/15 text-accent-300">{p.icon}</span>
              {p.text}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
