import en, { type Dictionary } from "./dictionaries/en";
import tr from "./dictionaries/tr";
import uz from "./dictionaries/uz";
import ru from "./dictionaries/ru";
import type { Locale } from "./config";

export * from "./config";
export type { Dictionary };

const dictionaries: Record<Locale, Dictionary> = { uz, tr, en, ru };

export function getDictionary(locale: Locale): Dictionary {
  return dictionaries[locale] ?? dictionaries.uz;
}

/** Replaces {placeholders} in a template. */
export function fmt(template: string, vars: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (_, k: string) => (vars[k] !== undefined ? String(vars[k]) : `{${k}}`));
}
