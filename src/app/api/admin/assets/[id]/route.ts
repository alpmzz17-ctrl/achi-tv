import { z } from "zod";
import { ok, parseBody, route } from "@/server/http";
import { requirePermission } from "@/server/auth/session";
import { setAssetRights } from "@/server/services/admin/assets";
import { actor } from "@/server/request";

const body = z.object({
  rightsOverride: z.enum(["OWNED", "LICENSED", "OPEN_LICENSE", "TRADEMARK_UNCLEARED", "UNKNOWN", "BLOCKED"]).nullable(),
  permissionRef: z.string().max(500).nullable().optional(),
  notes: z.string().max(1000).nullable().optional(),
});

/** Rights decision for one asset (licence on file, or block a wrong / disputed image). */
export const PATCH = route<{ id: string }>(async (req, { params }) => {
  const user = await requirePermission(req, "takedown:manage");
  return ok(await setAssetRights(params.id, await parseBody(req, body), actor(user, req)));
});
