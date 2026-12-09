import { ok, parseBody, route } from "@/server/http";
import { requirePermission } from "@/server/auth/session";
import { streamSourceInput } from "@/server/validation";
import { createSource, listSources } from "@/server/services/admin/streams";
import { actor } from "@/server/request";

export const GET = route(async (req) => {
  await requirePermission(req, "streams:read");
  return ok(await listSources());
});

export const POST = route(async (req) => {
  const user = await requirePermission(req, "streams:write");
  const input = await parseBody(req, streamSourceInput);
  return ok(await createSource(input, actor(user, req)), { status: 201 });
});
