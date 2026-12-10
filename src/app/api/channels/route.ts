import { ok, route } from "@/server/http";
import { listPublicChannels } from "@/server/services/channels";
import { requestLocale } from "@/server/request";

/** Authorized 24/7 live sports channels (live ones first). */
export const GET = route(async (req) => {
  const sport = req.nextUrl.searchParams.get("sport");
  return ok(await listPublicChannels(requestLocale(req), { sport }), { headers: { "cache-control": "public, max-age=30" } });
});
