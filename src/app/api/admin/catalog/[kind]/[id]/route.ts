import { z } from "zod";
import { Errors, ok, parseBody, route } from "@/server/http";
import { requirePermission } from "@/server/auth/session";
import { athleteInput, competitionInput, teamInput } from "@/server/validation";
import { deleteCatalogItem, upsertAthlete, upsertCompetition, upsertTeam } from "@/server/services/admin/catalog";
import { actor } from "@/server/request";

const kinds = z.enum(["competitions", "teams", "athletes"]);

export const PUT = route<{ kind: string; id: string }>(async (req, { params }) => {
  const user = await requirePermission(req, "catalog:write");
  const kind = kinds.safeParse(params.kind);
  if (!kind.success) throw Errors.notFound();
  const a = actor(user, req);
  const updated =
    kind.data === "competitions"
      ? await upsertCompetition(params.id, await parseBody(req, competitionInput), a)
      : kind.data === "teams"
        ? await upsertTeam(params.id, await parseBody(req, teamInput), a)
        : await upsertAthlete(params.id, await parseBody(req, athleteInput), a);
  return ok(updated);
});

export const DELETE = route<{ kind: string; id: string }>(async (req, { params }) => {
  const user = await requirePermission(req, "catalog:write");
  const kind = kinds.safeParse(params.kind);
  if (!kind.success) throw Errors.notFound();
  await deleteCatalogItem(kind.data, params.id, actor(user, req));
  return ok({ deleted: true });
});
