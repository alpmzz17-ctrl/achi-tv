import { z } from "zod";
import { ok, pageMeta, parseQuery, route } from "@/server/http";
import { requirePermission } from "@/server/auth/session";
import { assetSummary, listAssetRecords } from "@/server/services/admin/assets";

const query = z.object({
  kind: z.enum(["SPORT_IMAGE", "COMPETITION_LOGO", "TEAM_CREST", "ATHLETE_PHOTO"]).optional(),
  filter: z.enum(["all", "ok", "broken", "placeholder", "uncleared", "open", "blocked"]).default("all"),
  q: z.string().max(100).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(200).default(50),
});

/** Central asset registry: every entity image with its source, provider id, licence basis and load status. */
export const GET = route(async (req) => {
  await requirePermission(req, "events:read");
  const q = parseQuery(req, query);
  const [list, summary] = await Promise.all([listAssetRecords(q), assetSummary()]);
  return ok(list.items, { meta: { ...pageMeta(q.page, q.pageSize, list.total), summary, lastCheckedAt: list.lastCheckedAt } });
});
