import { ok, parseBody, route } from "@/server/http";
import { requireUser } from "@/server/auth/session";
import { preferencesSchema } from "@/server/validation";
import { getPreferences, updatePreferences } from "@/server/services/notifications";

export const GET = route(async (req) => {
  const user = await requireUser(req);
  return ok(await getPreferences(user.id));
});

export const PUT = route(async (req) => {
  const user = await requireUser(req);
  const patch = await parseBody(req, preferencesSchema);
  return ok(await updatePreferences(user.id, patch));
});
