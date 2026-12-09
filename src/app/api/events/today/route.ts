import { ok, route } from "@/server/http";
import { eventsForDays, todayKey } from "@/server/services/events";
import { requestLocale, requestTimezone } from "@/server/request";

/** Events of the viewer's local "today" (time zone from ?tz=, cookie, or default). */
export const GET = route(async (req) => {
  const tz = requestTimezone(req);
  const sport = req.nextUrl.searchParams.get("sport") ?? undefined;
  const items = await eventsForDays(requestLocale(req), tz, todayKey(tz), 1, { sport });
  return ok(items, { meta: { timezone: tz, day: todayKey(tz) } });
});
