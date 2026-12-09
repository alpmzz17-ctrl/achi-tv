import { NextResponse } from "next/server";
import { ok, parseBody, route, Errors } from "@/server/http";
import { getAuth, requireUser } from "@/server/auth/session";
import { profileSchema } from "@/server/validation";
import { toMeDTO, updateProfile } from "@/server/services/users";
import { prisma } from "@/server/db";
import { LOCALE_COOKIE } from "@/lib/i18n/config";

export const GET = route(async (req) => {
  const user = await getAuth(req);
  return ok({ user: user ? toMeDTO(user) : null }, { headers: { "cache-control": "no-store" } });
});

export const PATCH = route(async (req) => {
  const user = await requireUser(req);
  const input = await parseBody(req, profileSchema);
  let avatarUrl: string | null | undefined;
  if (input.avatarId !== undefined) {
    if (input.avatarId === null) avatarUrl = null;
    else {
      const asset = await prisma.mediaAsset.findFirst({ where: { id: input.avatarId, uploadedById: user.id } });
      if (!asset) throw Errors.unprocessable("Unknown avatar image");
      avatarUrl = asset.url;
    }
  }
  const updated = await updateProfile(user.id, { displayName: input.displayName, locale: input.locale, timezone: input.timezone, avatarUrl });
  const res = ok({
    user: toMeDTO({ ...user, displayName: updated.displayName, locale: updated.locale, timezone: updated.timezone, avatarUrl: updated.avatarUrl }),
  }) as NextResponse;
  if (input.locale) res.cookies.set(LOCALE_COOKIE, updated.locale, { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax" });
  return res;
});
