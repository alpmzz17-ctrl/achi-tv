import { z } from "zod";
import { Errors, ok, pageMeta, parseBody, parseQuery, route } from "@/server/http";
import { requirePermission } from "@/server/auth/session";
import { athleteInput, competitionInput, teamInput } from "@/server/validation";
import { listCatalog, upsertAthlete, upsertCompetition, upsertTeam } from "@/server/services/admin/catalog";
import { actor } from "@/server/request";

const kinds = z.enum(["competitions", "teams", "athletes"]);
const query = z.object({ q: z.string().max(100).optional(), sportId: z.string().max(64).optional(), page: z.coerce.number().int().min(1).default(1), pageSize: z.coerce.number().int().min(1).max(200).default(50) });

export const GET = route<{ kind: string }>(async (req, { params }) => {
  await requirePermission(req, "events:read");
  const kind = kinds.safeParse(params.kind);
  if (!kind.success) throw Errors.notFound();
  const q = parseQuery(req, query);
  const r = await listCatalog(kind.data, q);
  return ok(r.items, { meta: pageMeta(q.page, q.pageSize, r.total) });
});

export const POST = route<{ kind: string }>(async (req, { params }) => {
  const user = await requirePermission(req, "catalog:write");
  const kind = kinds.safeParse(params.kind);
  if (!kind.success) throw Errors.notFound();
  const a = actor(user, req);
  const created =
    kind.data === "competitions"
      ? await upsertCompetition(null, await parseBody(req, competitionInput), a)
      : kind.data === "teams"
        ? await upsertTeam(null, await parseBody(req, teamInput), a)
        : await upsertAthlete(null, await parseBody(req, athleteInput), a);
  return ok(created, { status: 201 });
});
