import { ok, parseBody, route } from "@/server/http";
import { requireUser } from "@/server/auth/session";
import { markReadSchema } from "@/server/validation";
import { markRead } from "@/server/services/notifications";

export const POST = route(async (req) => {
  const user = await requireUser(req);
  const { ids } = await parseBody(req, markReadSchema);
  return ok({ updated: await markRead(user.id, ids) });
});
