import { ok, parseBody, route } from "@/server/http";
import { requirePermission } from "@/server/auth/session";
import { licenseInput } from "@/server/validation";
import { addLicense } from "@/server/services/admin/streams";
import { actor } from "@/server/request";

export const POST = route<{ id: string }>(async (req, { params }) => {
  const user = await requirePermission(req, "streams:write");
  const l = await addLicense(params.id, await parseBody(req, licenseInput), actor(user, req));
  return ok({ id: l.id }, { status: 201 });
});
