import { ok, parseBody, route } from "@/server/http";
import { requireUser } from "@/server/auth/session";
import { favoriteSchema } from "@/server/validation";
import { addFavorite, listFavorites } from "@/server/services/favorites";
import { requestLocale } from "@/server/request";

export const GET = route(async (req) => {
  const user = await requireUser(req);
  return ok(await listFavorites(user.id, requestLocale(req, user.locale)), { headers: { "cache-control": "private, no-store" } });
});

export const POST = route(
  async (req) => {
    const user = await requireUser(req);
    const { targetType, targetId } = await parseBody(req, favoriteSchema);
    const fav = await addFavorite(user.id, targetType, targetId);
    return ok({ id: fav.id, targetType, targetId }, { status: 201 });
  },
  { rateLimit: { name: "api:favorites", limit: 60, windowSeconds: 60 } },
);
