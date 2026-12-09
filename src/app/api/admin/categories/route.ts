import { ok, parseBody, route } from "@/server/http";
import { requirePermission } from "@/server/auth/session";
import { categoryInput } from "@/server/validation";
import { createCategory, listAdminCategories } from "@/server/services/admin/catalog";
import { actor } from "@/server/request";

export const GET = route(async (req) => {
  await requirePermission(req, "events:read");
  return ok(await listAdminCategories());
});

export const POST = route(async (req) => {
  const user = await requirePermission(req, "catalog:write");
  return ok(await createCategory(await parseBody(req, categoryInput), actor(user, req)), { status: 201 });
});
