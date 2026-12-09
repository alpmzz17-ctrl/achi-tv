import { ok, parseBody, route } from "@/server/http";
import { requirePermission } from "@/server/auth/session";
import { reorderInput } from "@/server/validation";
import { reorderCategories } from "@/server/services/admin/catalog";
import { actor } from "@/server/request";

export const POST = route(async (req) => {
  const user = await requirePermission(req, "catalog:write");
  const { ids } = await parseBody(req, reorderInput);
  await reorderCategories(ids, actor(user, req));
  return ok({ reordered: ids.length });
});
