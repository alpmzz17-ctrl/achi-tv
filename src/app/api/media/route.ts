import { Errors, ok, route } from "@/server/http";
import { requireUser } from "@/server/auth/session";
import { hasPermission } from "@/server/auth/rbac";
import { MAX_UPLOAD_BYTES, storeImage } from "@/server/storage";
import { audit } from "@/server/services/audit";
import { actor } from "@/server/request";

/**
 * Image upload (multipart/form-data, field "file").
 * purpose=avatar is open to any signed-in user (resized to 512px); other purposes need media:upload.
 */
export const POST = route(
  async (req) => {
    const user = await requireUser(req);
    const form = await req.formData().catch(() => null);
    if (!form) throw Errors.badRequest("Expected multipart/form-data");
    const purpose = String(form.get("purpose") ?? "media");
    if (purpose !== "avatar" && !hasPermission(user.permissions, "media:upload")) throw Errors.forbidden();
    const file = form.get("file");
    if (!(file instanceof File)) throw Errors.badRequest("Missing file");
    if (file.size > MAX_UPLOAD_BYTES) throw Errors.badRequest("File is larger than 8 MB");
    const asset = await storeImage(Buffer.from(await file.arrayBuffer()), {
      uploadedById: user.id,
      alt: form.get("alt") ? String(form.get("alt")).slice(0, 200) : null,
      maxWidth: purpose === "avatar" ? 512 : 2400,
    });
    if (purpose !== "avatar") await audit({ ...{ actorId: user.id, ip: actor(user, req).ip }, action: "media.upload", entityType: "MediaAsset", entityId: asset.id, summary: asset.key });
    return ok({ id: asset.id, url: asset.url, width: asset.width, height: asset.height }, { status: 201 });
  },
  { rateLimit: { name: "api:upload", limit: 30, windowSeconds: 600 } },
);
