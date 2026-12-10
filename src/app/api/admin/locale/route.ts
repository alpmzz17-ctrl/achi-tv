import { NextResponse } from "next/server";
import { z } from "zod";
import { ok, parseBody, route } from "@/server/http";
import { requirePermission } from "@/server/auth/session";
import { prisma } from "@/server/db";
import { ADMIN_LOCALE_COOKIE, LOCALES } from "@/lib/i18n/config";

const input = z.object({ locale: z.enum(LOCALES) });

/** Saves the admin panel language for this user; the public site language is not touched. */
export const PUT = route(async (req) => {
  const user = await requirePermission(req, "admin:access");
  const { locale } = await parseBody(req, input);
  await prisma.user.update({ where: { id: user.id }, data: { adminLocale: locale } });
  const res = ok({ locale }) as NextResponse;
  res.cookies.set(ADMIN_LOCALE_COOKIE, locale, { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax" });
  return res;
});
