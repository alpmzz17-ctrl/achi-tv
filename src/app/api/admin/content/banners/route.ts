import { ok, parseBody, route } from "@/server/http";
import { requirePermission } from "@/server/auth/session";
import { bannerInput } from "@/server/validation";
import { listBanners, saveBanner } from "@/server/services/content";
import { actor } from "@/server/request";

export const GET = route(async (req) => {
  await requirePermission(req, "content:write");
  return ok(await listBanners());
});

export const POST = route(async (req) => {
  const user = await requirePermission(req, "content:write");
  return ok(await saveBanner(null, await parseBody(req, bannerInput), actor(user, req)), { status: 201 });
});
