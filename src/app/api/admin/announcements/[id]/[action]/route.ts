import { Errors, ok, route } from "@/server/http";
import { requirePermission } from "@/server/auth/session";
import { cancelAnnouncement, sendAnnouncementNow } from "@/server/services/admin/announcements";
import { actor } from "@/server/request";

/** POST /api/admin/announcements/:id/send | /cancel */
export const POST = route<{ id: string; action: string }>(async (req, { params }) => {
  const user = await requirePermission(req, "notifications:send");
  if (params.action === "send") return ok(await sendAnnouncementNow(params.id, actor(user, req)));
  if (params.action === "cancel") {
    await cancelAnnouncement(params.id, actor(user, req));
    return ok({ cancelled: true });
  }
  throw Errors.notFound();
});
