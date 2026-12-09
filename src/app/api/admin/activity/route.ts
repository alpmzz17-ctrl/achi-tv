import { z } from "zod";
import { ok, pageMeta, parseQuery, route } from "@/server/http";
import { requirePermission } from "@/server/auth/session";
import { activityLog } from "@/server/services/admin/analytics";

const query = z.object({ action: z.string().max(60).optional(), entityType: z.string().max(60).optional(), page: z.coerce.number().int().min(1).default(1), pageSize: z.coerce.number().int().min(1).max(100).default(50) });

export const GET = route(async (req) => {
  await requirePermission(req, "audit:read");
  const q = parseQuery(req, query);
  const r = await activityLog(q);
  return ok(r.items, { meta: pageMeta(q.page, q.pageSize, r.total) });
});
