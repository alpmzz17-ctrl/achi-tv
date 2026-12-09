import { ok, pageMeta, parseBody, parseQuery, route } from "@/server/http";
import { requirePermission } from "@/server/auth/session";
import { adminEventListQuery, eventInput } from "@/server/validation";
import { createEvent, listAdminEvents, toAdminEventDTO } from "@/server/services/admin/events";
import { actor } from "@/server/request";

export const GET = route(async (req) => {
  await requirePermission(req, "events:read");
  const q = parseQuery(req, adminEventListQuery);
  const r = await listAdminEvents(q);
  return ok(r.items, { meta: pageMeta(q.page, q.pageSize, r.total) });
});

export const POST = route(async (req) => {
  const user = await requirePermission(req, "events:write");
  const input = await parseBody(req, eventInput);
  if (input.isPublished) await requirePermission(req, "events:publish");
  const e = await createEvent(input, actor(user, req));
  return ok(toAdminEventDTO(e), { status: 201 });
});
