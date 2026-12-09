import { z } from "zod";
import { ok, parseQuery, route } from "@/server/http";
import { eventsForDays, todayKey } from "@/server/services/events";
import { requestLocale, requestTimezone } from "@/server/request";

const query = z.object({
  day: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
  days: z.coerce.number().int().min(1).max(14).default(1),
  sport: z.string().max(100).optional(),
  competition: z.string().max(100).optional(),
});

/** Calendar endpoint: events for `days` local days starting at `day` in the viewer's time zone. */
export const GET = route(async (req) => {
  const q = parseQuery(req, query);
  const tz = requestTimezone(req);
  const day = q.day ?? todayKey(tz);
  const items = await eventsForDays(requestLocale(req), tz, day, q.days, { sport: q.sport, competition: q.competition });
  return ok(items, { meta: { timezone: tz, day, days: q.days } });
});
