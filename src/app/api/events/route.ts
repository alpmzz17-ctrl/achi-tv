import { ok, pageMeta, parseQuery, route } from "@/server/http";
import { eventListQuery } from "@/server/validation";
import { listEvents } from "@/server/services/events";
import { requestLocale } from "@/server/request";

export const GET = route(
  async (req) => {
    const q = parseQuery(req, eventListQuery);
    const locale = requestLocale(req);
    const r = await listEvents({ ...q, featured: q.featured || undefined }, locale);
    return ok(r.items, { meta: pageMeta(r.page, r.pageSize, r.total) });
  },
  { rateLimit: { name: "api:events", limit: 240, windowSeconds: 60 } },
);
