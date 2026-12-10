import { LOCALE_LABELS, type Locale } from "./i18n/config";

export function safeTimeZone(tz: string | null | undefined, fallback = "Asia/Tashkent"): string {
  if (!tz) return fallback;
  try {
    new Intl.DateTimeFormat("en", { timeZone: tz });
    return tz;
  } catch {
    return fallback;
  }
}

export function formatTime(date: Date | string, locale: Locale, timeZone: string) {
  return new Intl.DateTimeFormat(LOCALE_LABELS[locale].intl, {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: safeTimeZone(timeZone),
  }).format(new Date(date));
}

// Uzbek (Latin) names. Several browsers ship ICU without Uzbek data and fall back to "M12 9",
// so Uzbek dates are formatted from these CLDR names instead of relying on the runtime.
const UZ_MONTHS_LONG = ["yanvar", "fevral", "mart", "aprel", "may", "iyun", "iyul", "avgust", "sentabr", "oktabr", "noyabr", "dekabr"];
const UZ_MONTHS_SHORT = ["yan", "fev", "mar", "apr", "may", "iyn", "iyl", "avg", "sen", "okt", "noy", "dek"];
const UZ_WEEKDAYS_LONG = ["yakshanba", "dushanba", "seshanba", "chorshanba", "payshanba", "juma", "shanba"];
const UZ_WEEKDAYS_SHORT = ["Yak", "Dush", "Sesh", "Chor", "Pay", "Jum", "Shan"];
const EN_WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function formatUzDate(date: Date, timeZone: string, opts: Intl.DateTimeFormatOptions) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", { timeZone, year: "numeric", month: "numeric", day: "numeric", weekday: "short" })
      .formatToParts(date)
      .map((p) => [p.type, p.value]),
  );
  const month = Number(parts.month) - 1;
  const weekday = EN_WEEKDAYS.indexOf(parts.weekday!);
  let out = `${Number(parts.day)}-${opts.month === "long" ? UZ_MONTHS_LONG[month] : UZ_MONTHS_SHORT[month]}`;
  if (opts.year) out += `, ${parts.year}`;
  if (opts.weekday) out = `${opts.weekday === "long" ? UZ_WEEKDAYS_LONG[weekday] : UZ_WEEKDAYS_SHORT[weekday]}, ${out}`;
  return out;
}

export function formatDate(date: Date | string, locale: Locale, timeZone: string, opts: Intl.DateTimeFormatOptions = {}) {
  const options: Intl.DateTimeFormatOptions = { weekday: "short", day: "numeric", month: "short", ...opts };
  if (locale === "uz") return formatUzDate(new Date(date), safeTimeZone(timeZone), options);
  return new Intl.DateTimeFormat(LOCALE_LABELS[locale].intl, { ...options, timeZone: safeTimeZone(timeZone) }).format(new Date(date));
}

export function formatDateTime(date: Date | string, locale: Locale, timeZone: string) {
  return `${formatDate(date, locale, timeZone)}, ${formatTime(date, locale, timeZone)}`;
}

/** YYYY-MM-DD of an instant in a time zone. */
export function dayKey(date: Date | string, timeZone: string): string {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: safeTimeZone(timeZone), year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date(date));
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")}`;
}

/** Offset (ms) of a time zone at a given instant: local = utc + offset. */
export function tzOffsetMs(timeZone: string, at: Date): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: safeTimeZone(timeZone),
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).formatToParts(at);
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value);
  const asUtc = Date.UTC(get("year"), get("month") - 1, get("day"), get("hour"), get("minute"), get("second"));
  return asUtc - Math.floor(at.getTime() / 1000) * 1000;
}

/** UTC instant of local midnight for a YYYY-MM-DD day in a time zone. */
export function startOfDayInTz(day: string, timeZone: string): Date {
  const [y, m, d] = day.split("-").map(Number);
  const guess = new Date(Date.UTC(y!, m! - 1, d!, 0, 0, 0));
  const offset = tzOffsetMs(timeZone, guess);
  const first = new Date(guess.getTime() - offset);
  // DST correction: recompute offset at the candidate instant
  const offset2 = tzOffsetMs(timeZone, first);
  return offset2 === offset ? first : new Date(guess.getTime() - offset2);
}

/** Converts a wall-clock "YYYY-MM-DDTHH:mm" in a time zone to a UTC Date. */
export function zonedLocalToUtc(local: string, timeZone: string): Date {
  const [datePart, timePart = "00:00"] = local.split("T");
  const [y, m, d] = datePart!.split("-").map(Number);
  const [hh, mm] = timePart.split(":").map(Number);
  const guess = new Date(Date.UTC(y!, m! - 1, d!, hh!, mm!, 0));
  const offset = tzOffsetMs(timeZone, guess);
  const first = new Date(guess.getTime() - offset);
  const offset2 = tzOffsetMs(timeZone, first);
  return offset2 === offset ? first : new Date(guess.getTime() - offset2);
}

/** Inverse of zonedLocalToUtc, for <input type="datetime-local"> values. */
export function utcToZonedLocal(date: Date | string, timeZone: string): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: safeTimeZone(timeZone),
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).formatToParts(new Date(date));
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "00";
  return `${get("year")}-${get("month")}-${get("day")}T${get("hour")}:${get("minute")}`;
}

export function addDays(day: string, n: number): string {
  const [y, m, d] = day.split("-").map(Number);
  const dt = new Date(Date.UTC(y!, m! - 1, d! + n));
  return dt.toISOString().slice(0, 10);
}

export function countdownParts(target: Date | string, now = Date.now()) {
  const diff = Math.max(0, new Date(target).getTime() - now);
  const s = Math.floor(diff / 1000);
  return { total: diff, days: Math.floor(s / 86400), hours: Math.floor((s % 86400) / 3600), minutes: Math.floor((s % 3600) / 60), seconds: s % 60 };
}

export function compactNumber(n: number, locale: Locale) {
  return new Intl.NumberFormat(LOCALE_LABELS[locale].intl, { notation: "compact", maximumFractionDigits: 1 }).format(n);
}

/**
 * Picks a plural form from a dictionary value written as "one:view|other:views" (CLDR categories:
 * zero, one, two, few, many, other). Values without ":" are returned as-is. Abbreviated thousands
 * ("1,2 тыс.") take the counted-noun form ("many" when the language has one, else "other").
 */
export function pluralForm(n: number, locale: Locale, spec: string): string {
  if (!spec.includes(":")) return spec;
  const forms = Object.fromEntries(spec.split("|").map((p) => p.split(":") as [string, string]));
  const category = n >= 1000 ? (forms.many ? "many" : "other") : new Intl.PluralRules(LOCALE_LABELS[locale].intl).select(n);
  return forms[category] ?? forms.other ?? "";
}

/** "1,2 тыс. просмотров" / "3 views" — a compact count with a correctly inflected noun. */
export function countLabel(n: number, locale: Locale, spec: string): string {
  return `${compactNumber(n, locale)} ${pluralForm(n, locale, spec)}`;
}

/**
 * Providers send rounds in English ("Round 14", "Regular Season - 14", "Matchday 14"). The page
 * already shows a localized "Round" label, so only the number is kept; anything else ("Final") is shown as sent.
 */
export function roundNumber(round: string): string {
  const m = round.trim().match(/^(?:round|matchday|regular season)\s*-?\s*(\d+)$/i);
  return m ? m[1]! : round;
}

export function slugify(input: string): string {
  const map: Record<string, string> = { ı: "i", İ: "i", ş: "s", Ş: "s", ğ: "g", Ğ: "g", ç: "c", Ç: "c", ö: "o", Ö: "o", ü: "u", Ü: "u", "ʻ": "", "’": "", "'": "" };
  return input
    .split("")
    .map((c) => map[c] ?? c)
    .join("")
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}
