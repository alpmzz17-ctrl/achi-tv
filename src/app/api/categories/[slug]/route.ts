import { Errors, ok, route } from "@/server/http";
import { getCategory, listCompetitions } from "@/server/services/categories";
import { liveEvents, upcomingEvents } from "@/server/services/events";
import { requestLocale } from "@/server/request";

export const GET = route<{ slug: string }>(async (req, { params }) => {
  const locale = requestLocale(req);
  const category = await getCategory(params.slug, locale);
  if (!category) throw Errors.notFound("Category not found");
  const [live, upcoming, competitions] = await Promise.all([liveEvents(locale, category.slug), upcomingEvents(locale, { sport: category.slug, limit: 30 }), listCompetitions(category.slug)]);
  return ok({ category, live, upcoming, competitions });
});
