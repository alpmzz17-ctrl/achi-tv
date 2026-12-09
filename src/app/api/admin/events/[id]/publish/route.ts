import { ok, parseBody, route } from "@/server/http";
import { requirePermission } from "@/server/auth/session";
import { eventPublishInput } from "@/server/validation";
import { setEventPublished } from "@/server/services/admin/events";
import { actor } from "@/server/request";

export const POST = route<{ id: string }>(async (req, { params }) => {
  const user = await requirePermission(req, "events:publish");
  const { published } = await parseBody(req, eventPublishInput);
  const e = await setEventPublished(params.id, published, actor(user, req));
  return ok({ id: e.id, isPublished: e.isPublished });
});
