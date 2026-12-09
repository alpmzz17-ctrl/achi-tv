import { ok, route } from "@/server/http";
import { globalSearch } from "@/server/services/search";
import { requestLocale } from "@/server/request";

export const GET = route(
  async (req) => {
    const q = req.nextUrl.searchParams.get("q") ?? "";
    return ok(await globalSearch(q, requestLocale(req)));
  },
  { rateLimit: { name: "api:search", limit: 120, windowSeconds: 60 } },
);
