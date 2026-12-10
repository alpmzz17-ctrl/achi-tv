/** Admin date formatting in an explicit time zone, so server render and client hydration agree. */
import { LOCALE_LABELS, type Locale } from "./i18n/config";

export function formatDateTime(iso: string | Date | null | undefined, timeZone: string, withTime = true, locale: Locale = "en") {
  if (!iso) return "—";
  const d = typeof iso === "string" ? new Date(iso) : iso;
  if (Number.isNaN(d.getTime())) return "—";
  try {
    // Uzbek ICU data is missing in some runtimes; en-GB keeps day-month order there
    const tag = locale === "uz" ? "en-GB" : LOCALE_LABELS[locale].intl;
    return d.toLocaleString(tag, withTime ? { dateStyle: "medium", timeStyle: "short", timeZone } : { dateStyle: "medium", timeZone });
  } catch {
    return d.toISOString().slice(0, withTime ? 16 : 10).replace("T", " ") + " UTC";
  }
}
