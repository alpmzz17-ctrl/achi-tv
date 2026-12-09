import { ok, route } from "@/server/http";
import { requirePermission } from "@/server/auth/session";
import { recentPlaybackErrors } from "@/server/services/admin/streams";

export const GET = route(async (req) => {
  await requirePermission(req, "streams:read");
  return ok(await recentPlaybackErrors(100));
});
