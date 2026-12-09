import { ok, route } from "@/server/http";
import { requirePermission } from "@/server/auth/session";
import { dashboardStats } from "@/server/services/admin/analytics";

export const GET = route(async (req) => {
  await requirePermission(req, "analytics:read");
  return ok(await dashboardStats(), { headers: { "cache-control": "no-store" } });
});
