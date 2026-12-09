import { ok, parseBody, route } from "@/server/http";
import { requirePermission } from "@/server/auth/session";
import { eventStatusInput } from "@/server/validation";
import { setEventStatus } from "@/server/services/admin/events";
import { actor } from "@/server/request";

/** Mark live / finished / cancelled / postponed / scheduled. */
export const POST = route<{ id: string }>(async (req, { params }) => {
  const user = await requirePermission(req, "events:write");
  const { status } = await parseBody(req, eventStatusInput);
  const e = await setEventStatus(params.id, status, actor(user, req));
  return ok({ id: e.id, status: e.status });
});
