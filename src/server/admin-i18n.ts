import "server-only";
import { cookies } from "next/headers";
import { getDictionary } from "@/lib/i18n";
import { ADMIN_LOCALE_COOKIE, isLocale, normalizeLocale, type Locale } from "@/lib/i18n/config";
import { adminTranslator } from "@/lib/i18n/admin";
import { getCurrentUser } from "./auth/current-user";
import { getTimezone } from "./i18n";

/** Admin language: this device's admin choice → the user's saved admin language → their site language. */
export async function getAdminLocale(): Promise<Locale> {
  const store = await cookies();
  const c = store.get(ADMIN_LOCALE_COOKIE)?.value;
  if (isLocale(c)) return c;
  const user = await getCurrentUser();
  if (user?.adminLocale && isLocale(user.adminLocale)) return user.adminLocale;
  return normalizeLocale(user?.locale, "en");
}

/** For admin Server Components: `at` translates admin strings, `t` is the shared dictionary (statuses etc.). */
export async function getAdminI18n() {
  const [locale, timezone] = await Promise.all([getAdminLocale(), getTimezone()]);
  return { locale, timezone, at: adminTranslator(locale), t: getDictionary(locale) };
}
