import { ok, route } from "@/server/http";
import { requirePermission } from "@/server/auth/session";
import { syncAssetRegistry } from "@/server/assets/sync";
import { audit } from "@/server/services/audit";
import { actor } from "@/server/request";

/** Rebuilds the registry and checks that every image loads. */
export const POST = route(async (req) => {
  const user = await requirePermission(req, "catalog:write");
  const summary = await syncAssetRegistry();
  const a = actor(user, req);
  await audit({ actorId: a.id, action: "asset.audit", entityType: "AssetRecord", summary: `${summary.total} assets, ${summary.broken} broken, ${summary.placeholder} placeholders`, ip: a.ip });
  return ok(summary);
});
