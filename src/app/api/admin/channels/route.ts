import { ok, parseBody, route } from "@/server/http";
import { requirePermission } from "@/server/auth/session";
import { liveChannelInput } from "@/server/validation";
import { adminListChannels, createChannel } from "@/server/services/channels";
import { actor } from "@/server/request";
import { invalidate, CacheNS } from "@/server/cache";

export const GET = route(async (req) => {
  await requirePermission(req, "streams:read");
  return ok(await adminListChannels());
});

export const POST = route(async (req) => {
  const user = await requirePermission(req, "streams:write");
  const input = await parseBody(req, liveChannelInput);
  const c = await createChannel({ ...input, sourceId: input.sourceId || null }, actor(user, req));
  await invalidate(...Object.values(CacheNS));
  return ok(c, { status: 201 });
});
