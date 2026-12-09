import { Errors, ok, route } from "@/server/http";
import { getEventDetail, relatedEvents } from "@/server/services/events";
import { requestLocale } from "@/server/request";

export const GET = route<{ id: string }>(async (req, { params }) => {
  const locale = requestLocale(req);
  const event = await getEventDetail(params.id, locale);
  if (!event) throw Errors.notFound("Event not found");
  const related = await relatedEvents(event, locale);
  return ok({ event, related });
});
