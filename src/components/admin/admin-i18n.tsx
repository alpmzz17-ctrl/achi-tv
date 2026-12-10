"use client";

import { createContext, useContext, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Languages } from "lucide-react";
import { getDictionary, type Dictionary } from "@/lib/i18n";
import { LOCALE_LABELS, LOCALES, type Locale } from "@/lib/i18n/config";
import { adminTranslator, type AdminT } from "@/lib/i18n/admin";
import { api } from "@/lib/api-client";
import { cn } from "@/lib/cn";

type AdminI18n = { locale: Locale; at: AdminT; t: Dictionary };

const Ctx = createContext<AdminI18n>({ locale: "en", at: adminTranslator("en"), t: getDictionary("en") });

export function AdminI18nProvider({ locale, children }: { locale: Locale; children: React.ReactNode }) {
  const value = useMemo(() => ({ locale, at: adminTranslator(locale), t: getDictionary(locale) }), [locale]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

/** `at("…")` for admin strings, `t` for shared dictionary entries such as event statuses. */
export function useAdminT() {
  return useContext(Ctx);
}

/** Admin language switch; independent of the public site language. */
export function AdminLanguageSelect({ className }: { className?: string }) {
  const { locale, at } = useAdminT();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  return (
    <label className={cn("flex items-center gap-2 text-xs text-muted", className)}>
      <Languages className="size-3.5 shrink-0" aria-hidden />
      <span className="sr-only">{at("Admin language")}</span>
      <select
        value={locale}
        disabled={busy}
        aria-label={at("Admin language")}
        onChange={async (e) => {
          setBusy(true);
          try {
            await api("/api/admin/locale", { method: "PUT", json: { locale: e.target.value } });
            router.refresh();
          } finally {
            setBusy(false);
          }
        }}
        className="h-8 min-w-0 flex-1 rounded-md border border-line bg-ink-850 px-2 text-xs font-semibold text-fg"
      >
        {LOCALES.map((l) => (
          <option key={l} value={l}>
            {LOCALE_LABELS[l].name}
          </option>
        ))}
      </select>
    </label>
  );
}
