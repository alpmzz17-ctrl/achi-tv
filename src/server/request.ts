import type { NextRequest } from "next/server";
import { LOCALE_COOKIE, normalizeLocale, type Locale } from "@/lib/i18n/config";
import { safeTimeZone } from "@/lib/format";
import { env } from "./env";
import { clientIp } from "./http";

export const TZ_COOKIE = "achi_tz";
export const ANON_COOKIE = "achi_vid";

function cookie(req: NextRequest | Request, name: string): string | undefined {
  if ("cookies" in req && typeof (req as NextRequest).cookies?.get === "function") return (req as NextRequest).cookies.get(name)?.value;
  const header = req.headers.get("cookie") ?? "";
  for (const part of header.split(";")) {
    const [k, ...v] = part.trim().split("=");
    if (k === name) return decodeURIComponent(v.join("="));
  }
  return undefined;
}

/** ?locale= → locale cookie → Accept-Language → DEFAULT_LOCALE. */
export function requestLocale(req: NextRequest | Request, userLocale?: string | null): Locale {
  const url = new URL(req.url);
  const q = url.searchParams.get("locale");
  if (q) return normalizeLocale(q, env().DEFAULT_LOCALE);
  const c = cookie(req, LOCALE_COOKIE);
  if (c) return normalizeLocale(c, env().DEFAULT_LOCALE);
  if (userLocale) return normalizeLocale(userLocale, env().DEFAULT_LOCALE);
  const al = req.headers.get("accept-language");
  if (al) return normalizeLocale(al.split(",")[0], env().DEFAULT_LOCALE);
  return env().DEFAULT_LOCALE;
}

export function requestTimezone(req: NextRequest | Request, userTz?: string | null): string {
  const url = new URL(req.url);
  return safeTimeZone(url.searchParams.get("tz") ?? cookie(req, TZ_COOKIE) ?? userTz ?? env().DEFAULT_TIMEZONE, env().DEFAULT_TIMEZONE);
}

export function anonymousId(req: NextRequest | Request): string | null {
  const v = cookie(req, ANON_COOKIE);
  return v && /^[A-Za-z0-9_-]{16,64}$/.test(v) ? v : null;
}

export function actor(user: { id: string }, req: Request) {
  return { id: user.id, ip: clientIp(req) };
}
