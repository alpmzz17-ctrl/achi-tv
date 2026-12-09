import "server-only";
import { cookies, headers } from "next/headers";
import { getDictionary } from "@/lib/i18n";
import { LOCALE_COOKIE, normalizeLocale, type Locale } from "@/lib/i18n/config";
import { safeTimeZone } from "@/lib/format";
import { getCurrentUser } from "./auth/current-user";
import { TZ_COOKIE } from "./request";

/** Locale for Server Components: cookie → signed-in user → Accept-Language → default (uz). */
export async function getLocale(): Promise<Locale> {
  const fallback = normalizeLocale(process.env.DEFAULT_LOCALE, "uz");
  const store = await cookies();
  const c = store.get(LOCALE_COOKIE)?.value;
  if (c) return normalizeLocale(c, fallback);
  const user = await getCurrentUser();
  if (user) return normalizeLocale(user.locale, fallback);
  const al = (await headers()).get("accept-language");
  return al ? normalizeLocale(al.split(",")[0], fallback) : fallback;
}

export async function getTimezone(): Promise<string> {
  const fallback = process.env.DEFAULT_TIMEZONE ?? "Asia/Tashkent";
  const store = await cookies();
  const c = store.get(TZ_COOKIE)?.value;
  if (c) return safeTimeZone(c, fallback);
  const user = await getCurrentUser();
  return safeTimeZone(user?.timezone, fallback);
}

export async function getI18n() {
  const [locale, timezone] = await Promise.all([getLocale(), getTimezone()]);
  return { locale, timezone, t: getDictionary(locale) };
}
