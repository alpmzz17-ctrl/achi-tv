import { clientIp, ok, parseBody, route } from "@/server/http";
import { requirePermission } from "@/server/auth/session";
import { adminUserUpdate } from "@/server/validation";
import { getUserDetail, updateUser } from "@/server/services/admin/users";

export const GET = route<{ id: string }>(async (req, { params }) => {
  await requirePermission(req, "users:read");
  return ok(await getUserDetail(params.id));
});

/** Suspend / restore / change role. */
export const PATCH = route<{ id: string }>(async (req, { params }) => {
  const user = await requirePermission(req, "users:write");
  const patch = await parseBody(req, adminUserUpdate);
  return ok(await updateUser(params.id, patch, user, clientIp(req)));
});
