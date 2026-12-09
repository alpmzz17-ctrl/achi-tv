import { ok, parseBody, route } from "@/server/http";
import { requirePermission } from "@/server/auth/session";
import { eventInput } from "@/server/validation";
import { archiveEvent, getAdminEvent, purgeEvent, toAdminEventDTO, updateEvent } from "@/server/services/admin/events";
import { actor } from "@/server/request";
import { prisma } from "@/server/db";

export const GET = route<{ id: string }>(async (req, { params }) => {
  await requirePermission(req, "events:read");
  return ok(await getAdminEvent(params.id));
});

export const PUT = route<{ id: string }>(async (req, { params }) => {
  const user = await requirePermission(req, "events:write");
  const input = await parseBody(req, eventInput);
  const current = await prisma.event.findUnique({ where: { id: params.id }, select: { isPublished: true } });
  if (current && current.isPublished !== input.isPublished) await requirePermission(req, "events:publish");
  return ok(toAdminEventDTO(await updateEvent(params.id, input, actor(user, req))));
});

/** Archives (soft-deletes) the event. ?purge=1 permanently deletes it (requires roles:manage). */
export const DELETE = route<{ id: string }>(async (req, { params }) => {
  if (req.nextUrl.searchParams.get("purge") === "1") {
    const user = await requirePermission(req, "roles:manage");
    await purgeEvent(params.id, actor(user, req));
    return ok({ purged: true });
  }
  const user = await requirePermission(req, "events:delete");
  await archiveEvent(params.id, actor(user, req));
  return ok({ archived: true });
});
