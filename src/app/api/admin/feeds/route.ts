import { ok, parseBody, route } from "@/server/http";
import { requirePermission } from "@/server/auth/session";
import { dataFeedInput } from "@/server/validation";
import { createFeed, listFeeds, providerOverview } from "@/server/services/admin/feeds";
import { actor } from "@/server/request";

/** Sports-data feeds plus the provider catalogue (configuration state, quotas, presets). */
export const GET = route(async (req) => {
  await requirePermission(req, "providers:read");
  const [feeds, providers] = await Promise.all([listFeeds(), providerOverview()]);
  return ok({ feeds, providers });
});

export const POST = route(async (req) => {
  const user = await requirePermission(req, "providers:write");
  return ok(await createFeed(await parseBody(req, dataFeedInput), actor(user, req)), { status: 201 });
});
