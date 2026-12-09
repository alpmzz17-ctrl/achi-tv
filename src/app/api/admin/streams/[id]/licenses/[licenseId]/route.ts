import { ok, route } from "@/server/http";
import { requirePermission } from "@/server/auth/session";
import { deleteLicense } from "@/server/services/admin/streams";
import { actor } from "@/server/request";

export const DELETE = route<{ id: string; licenseId: string }>(async (req, { params }) => {
  const user = await requirePermission(req, "streams:write");
  await deleteLicense(params.id, params.licenseId, actor(user, req));
  return ok({ deleted: true });
});
