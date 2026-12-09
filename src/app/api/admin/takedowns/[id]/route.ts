import { ok, parseBody, route } from "@/server/http";
import { requirePermission } from "@/server/auth/session";
import { takedownUpdate } from "@/server/validation";
import { updateTakedown } from "@/server/services/content";
import { actor } from "@/server/request";

export const PATCH = route<{ id: string }>(async (req, { params }) => {
  const user = await requirePermission(req, "takedown:manage");
  return ok(await updateTakedown(params.id, await parseBody(req, takedownUpdate), actor(user, req)));
});
