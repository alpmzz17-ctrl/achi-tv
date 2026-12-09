import { ok, parseBody, route } from "@/server/http";
import { requirePermission } from "@/server/auth/session";
import { contentPageInput } from "@/server/validation";
import { savePage } from "@/server/services/content";
import { actor } from "@/server/request";

export const PUT = route<{ slug: string }>(async (req, { params }) => {
  const user = await requirePermission(req, "content:write");
  return ok(await savePage(params.slug, await parseBody(req, contentPageInput), actor(user, req)));
});
