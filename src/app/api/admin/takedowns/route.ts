import { ok, route } from "@/server/http";
import { requirePermission } from "@/server/auth/session";
import { listTakedowns } from "@/server/services/content";

export const GET = route(async (req) => {
  await requirePermission(req, "takedown:manage");
  return ok(await listTakedowns(req.nextUrl.searchParams.get("status") ?? undefined));
});
