import { ok, route } from "@/server/http";
import { requireUser } from "@/server/auth/session";
import { removeFavorite, removeFavoriteByTarget } from "@/server/services/favorites";
import { targetType } from "@/server/validation";

/**
 * DELETE /api/favorites/:id — removes a favorite by its id.
 * With ?targetType=EVENT the id is interpreted as the target's id (convenience for toggles).
 */
export const DELETE = route<{ id: string }>(async (req, { params }) => {
  const user = await requireUser(req);
  const tt = req.nextUrl.searchParams.get("targetType");
  if (tt) await removeFavoriteByTarget(user.id, targetType.parse(tt), params.id);
  else await removeFavorite(user.id, params.id);
  return ok({ removed: true });
});
