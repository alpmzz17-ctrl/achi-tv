import { ok, route } from "@/server/http";
import { liveEvents } from "@/server/services/events";
import { requestLocale } from "@/server/request";

export const GET = route(async (req) => {
  const sport = req.nextUrl.searchParams.get("sport") ?? undefined;
  return ok(await liveEvents(requestLocale(req), sport), { headers: { "cache-control": "public, max-age=10, stale-while-revalidate=20" } });
});
