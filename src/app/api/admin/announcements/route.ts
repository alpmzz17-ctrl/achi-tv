import { ok, parseBody, route } from "@/server/http";
import { requirePermission } from "@/server/auth/session";
import { announcementInput } from "@/server/validation";
import { createAnnouncement, deliveryOverview, listAnnouncements } from "@/server/services/admin/announcements";
import { actor } from "@/server/request";

export const GET = route(async (req) => {
  await requirePermission(req, "notifications:send");
  const [announcements, delivery] = await Promise.all([listAnnouncements(), deliveryOverview()]);
  return ok({ announcements, delivery });
});

export const POST = route(async (req) => {
  const user = await requirePermission(req, "notifications:send");
  const a = await createAnnouncement(await parseBody(req, announcementInput), actor(user, req));
  return ok({ id: a.id, status: a.status }, { status: 201 });
});
