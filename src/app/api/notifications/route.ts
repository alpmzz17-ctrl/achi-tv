import { ok, pageMeta, paginationSchema, parseQuery, route } from "@/server/http";
import { requireUser } from "@/server/auth/session";
import { listInbox } from "@/server/services/notifications";

export const GET = route(async (req) => {
  const user = await requireUser(req);
  const { page, pageSize } = parseQuery(req, paginationSchema);
  const r = await listInbox(user.id, page, pageSize);
  return ok(r.items, { meta: { ...pageMeta(page, pageSize, r.total), unread: r.unread }, headers: { "cache-control": "private, no-store" } });
});
