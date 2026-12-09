import { z } from "zod";
import { ok, parseBody, route } from "@/server/http";
import { requirePermission } from "@/server/auth/session";
import { streamSourceInput } from "@/server/validation";
import { deleteSource, getSource, setSourceEnabled, updateSource } from "@/server/services/admin/streams";
import { actor } from "@/server/request";

export const GET = route<{ id: string }>(async (req, { params }) => {
  await requirePermission(req, "streams:read");
  return ok(await getSource(params.id));
});

export const PUT = route<{ id: string }>(async (req, { params }) => {
  const user = await requirePermission(req, "streams:write");
  return ok(await updateSource(params.id, await parseBody(req, streamSourceInput), actor(user, req)));
});

/** Enable / disable a source without touching its configuration. */
export const PATCH = route<{ id: string }>(async (req, { params }) => {
  const user = await requirePermission(req, "streams:write");
  const { isEnabled } = await parseBody(req, z.object({ isEnabled: z.boolean() }));
  return ok(await setSourceEnabled(params.id, isEnabled, actor(user, req)));
});

export const DELETE = route<{ id: string }>(async (req, { params }) => {
  const user = await requirePermission(req, "streams:write");
  await deleteSource(params.id, actor(user, req));
  return ok({ deleted: true });
});
