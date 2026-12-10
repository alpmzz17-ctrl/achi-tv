import { ok, parseBody, route } from "@/server/http";
import { requirePermission } from "@/server/auth/session";
import { liveChannelInput } from "@/server/validation";
import { deleteChannel, updateChannel } from "@/server/services/channels";
import { actor } from "@/server/request";
import { invalidate, CacheNS } from "@/server/cache";

export const PUT = route<{ id: string }>(async (req, { params }) => {
  const user = await requirePermission(req, "streams:write");
  const input = await parseBody(req, liveChannelInput);
  const c = await updateChannel(params.id, { ...input, sourceId: input.sourceId || null }, actor(user, req));
  await invalidate(...Object.values(CacheNS));
  return ok(c);
});

export const DELETE = route<{ id: string }>(async (req, { params }) => {
  const user = await requirePermission(req, "streams:write");
  await deleteChannel(params.id, actor(user, req));
  await invalidate(...Object.values(CacheNS));
  return ok({ deleted: true });
});
