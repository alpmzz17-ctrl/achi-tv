import { ok, route } from "@/server/http";
import { requirePermission } from "@/server/auth/session";
import { runFeedNow } from "@/server/services/admin/feeds";
import { actor } from "@/server/request";

/** Runs one feed immediately (ignores the schedule but not provider rate limits). */
export const POST = route<{ id: string }>(
  async (req, { params }) => {
    const user = await requirePermission(req, "providers:write");
    return ok(await runFeedNow(params.id, actor(user, req)));
  },
  { rateLimit: { name: "admin:feed-sync", limit: 10, windowSeconds: 60 } },
);
