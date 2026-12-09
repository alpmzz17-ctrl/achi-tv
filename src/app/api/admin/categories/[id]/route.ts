import { ok, parseBody, route } from "@/server/http";
import { requirePermission } from "@/server/auth/session";
import { categoryInput } from "@/server/validation";
import { deleteCategory, updateCategory } from "@/server/services/admin/catalog";
import { actor } from "@/server/request";

export const PUT = route<{ id: string }>(async (req, { params }) => {
  const user = await requirePermission(req, "catalog:write");
  return ok(await updateCategory(params.id, await parseBody(req, categoryInput), actor(user, req)));
});

export const DELETE = route<{ id: string }>(async (req, { params }) => {
  const user = await requirePermission(req, "catalog:write");
  await deleteCategory(params.id, actor(user, req));
  return ok({ deleted: true });
});
