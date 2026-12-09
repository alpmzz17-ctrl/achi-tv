import { ok, route } from "@/server/http";
import { listCompetitions } from "@/server/services/categories";

export const GET = route(async (req) => ok(await listCompetitions(req.nextUrl.searchParams.get("sport") ?? undefined)));
