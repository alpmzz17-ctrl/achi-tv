/**
 * Admin panel translations.
 *
 * Admin strings are written in English directly in the components and wrapped in `at("…")`; the English
 * source text is the key. uz / tr / ru map every key to a translation. `tests/unit/admin-i18n.test.ts`
 * scans the admin source for `at("…")` calls and fails if any language is missing a key, so a new
 * admin string cannot ship untranslated. Placeholders use `{name}` and are filled from `vars`.
 */
import type { Locale } from "../config";
import ru from "./ru";
import tr from "./tr";
import uz from "./uz";

export type AdminMessages = Record<string, string>;
export type AdminVars = Record<string, string | number>;
export type AdminT = (key: string, vars?: AdminVars) => string;

export const ADMIN_MESSAGES: Record<Exclude<Locale, "en">, AdminMessages> = { uz, tr, ru };

function interpolate(text: string, vars?: AdminVars) {
  return vars ? text.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m)) : text;
}

/**
 * Marks an English admin string that is translated later through a variable, e.g. `at(KIND_HELP[kind])`.
 * Returns the text unchanged; it only lets the key test see the string.
 */
export const msg = (text: string) => text;

export function adminTranslator(locale: Locale): AdminT {
  const table = locale === "en" ? null : ADMIN_MESSAGES[locale];
  return (key, vars) => interpolate(table?.[key] ?? key, vars);
}
