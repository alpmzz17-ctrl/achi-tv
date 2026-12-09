import { ok, parseBody, route } from "@/server/http";
import { requirePermission } from "@/server/auth/session";
import { bannerInput } from "@/server/validation";
import { deleteBanner, saveBanner } from "@/server/services/content";
import { actor } from "@/server/request";

export const PUT = route<{ id: string }>(async (req, { params }) => {
  const user = await requirePermission(req, "content:write");
  return ok(await saveBanner(params.id, await parseBody(req, bannerInput), actor(user, req)));
});

export const DELETE = route<{ id: string }>(async (req, { params }) => {
  const user = await requirePermission(req, "content:write");
  await deleteBanner(params.id, actor(user, req));
  return ok({ deleted: true });
});
