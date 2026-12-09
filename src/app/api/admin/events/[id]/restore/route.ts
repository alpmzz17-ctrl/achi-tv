import { ok, route } from "@/server/http";
import { requirePermission } from "@/server/auth/session";
import { restoreEvent } from "@/server/services/admin/events";
import { actor } from "@/server/request";

export const POST = route<{ id: string }>(async (req, { params }) => {
  const user = await requirePermission(req, "events:delete");
  await restoreEvent(params.id, actor(user, req));
  return ok({ restored: true });
});
