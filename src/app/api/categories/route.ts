import { ok, route } from "@/server/http";
import { listCategories } from "@/server/services/categories";
import { requestLocale } from "@/server/request";

export const GET = route(async (req) => ok(await listCategories(requestLocale(req)), { headers: { "cache-control": "public, max-age=30" } }));
