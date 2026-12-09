import { ok, route } from "@/server/http";
import { requirePermission } from "@/server/auth/session";
import { runHealthCheck } from "@/server/services/admin/streams";
import { actor } from "@/server/request";

export const POST = route<{ id: string }>(
  async (req, { params }) => {
    const user = await requirePermission(req, "streams:read");
    return ok(await runHealthCheck(params.id, actor(user, req)));
  },
  { rateLimit: { name: "admin:stream-check", limit: 30, windowSeconds: 60 } },
);
