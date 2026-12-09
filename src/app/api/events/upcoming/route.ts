import { ok, route } from "@/server/http";
import { upcomingEvents } from "@/server/services/events";
import { requestLocale } from "@/server/request";

export const GET = route(async (req) => {
  const sport = req.nextUrl.searchParams.get("sport") ?? undefined;
  const limit = Math.min(100, Math.max(1, Number(req.nextUrl.searchParams.get("limit") ?? 24) || 24));
  return ok(await upcomingEvents(requestLocale(req), { sport, limit }), { headers: { "cache-control": "public, max-age=20, stale-while-revalidate=40" } });
});
