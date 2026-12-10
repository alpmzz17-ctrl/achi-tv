import { ok, parseBody, route } from "@/server/http";
import { requirePermission } from "@/server/auth/session";
import { dataFeedInput } from "@/server/validation";
import { deleteFeed, feedRuns, updateFeed } from "@/server/services/admin/feeds";
import { actor } from "@/server/request";

export const GET = route<{ id: string }>(async (req, { params }) => {
  await requirePermission(req, "providers:read");
  return ok({ runs: await feedRuns(params.id) });
});

export const PUT = route<{ id: string }>(async (req, { params }) => {
  const user = await requirePermission(req, "providers:write");
  return ok(await updateFeed(params.id, await parseBody(req, dataFeedInput), actor(user, req)));
});

export const DELETE = route<{ id: string }>(async (req, { params }) => {
  const user = await requirePermission(req, "providers:write");
  await deleteFeed(params.id, actor(user, req));
  return ok({ deleted: true });
});
