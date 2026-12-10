export const LOCALES = ["uz", "tr", "en", "ru"] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = "uz";
export const LOCALE_COOKIE = "achi_locale";
/** The admin panel keeps its own language, independent of the public site. */
export const ADMIN_LOCALE_COOKIE = "achi_admin_locale";

export const LOCALE_LABELS: Record<Locale, { short: string; name: string; intl: string }> = {
  uz: { short: "UZ", name: "Oʻzbekcha", intl: "uz-Latn-UZ" },
  tr: { short: "TR", name: "Türkçe", intl: "tr-TR" },
  en: { short: "EN", name: "English", intl: "en-GB" },
  ru: { short: "RU", name: "Русский", intl: "ru-RU" },
};

export function isLocale(v: unknown): v is Locale {
  return typeof v === "string" && (LOCALES as readonly string[]).includes(v);
}

export function normalizeLocale(v: string | null | undefined, fallback: Locale = DEFAULT_LOCALE): Locale {
  if (!v) return fallback;
  const base = v.toLowerCase().split(/[-_]/)[0];
  return isLocale(base) ? base : fallback;
}

export type Localized = Partial<Record<Locale, string>>;

/** Picks the best translation from a { uz, tr, en, ru } JSON value (falls back to en, uz, tr). */
export function pickLocalized(value: unknown, locale: Locale): string {
  if (typeof value === "string") return value;
  if (!value || typeof value !== "object") return "";
  const v = value as Localized;
  return v[locale] || v.en || v.uz || v.tr || v.ru || "";
}
