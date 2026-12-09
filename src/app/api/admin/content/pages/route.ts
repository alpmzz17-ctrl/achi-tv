import { ok, route } from "@/server/http";
import { requirePermission } from "@/server/auth/session";
import { listPages } from "@/server/services/content";

export const GET = route(async (req) => {
  await requirePermission(req, "content:write");
  return ok(await listPages());
});
