import { ok, route } from "@/server/http";
import { requirePermission } from "@/server/auth/session";
import { listRoles } from "@/server/services/admin/users";

export const GET = route(async (req) => {
  await requirePermission(req, "users:read");
  return ok(await listRoles());
});
