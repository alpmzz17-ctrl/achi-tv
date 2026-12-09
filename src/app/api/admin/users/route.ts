import { ok, pageMeta, parseQuery, route } from "@/server/http";
import { requirePermission } from "@/server/auth/session";
import { adminUserListQuery } from "@/server/validation";
import { listUsers } from "@/server/services/admin/users";

export const GET = route(async (req) => {
  await requirePermission(req, "users:read");
  const q = parseQuery(req, adminUserListQuery);
  const r = await listUsers(q);
  return ok(r.items, { meta: pageMeta(q.page, q.pageSize, r.total) });
});
