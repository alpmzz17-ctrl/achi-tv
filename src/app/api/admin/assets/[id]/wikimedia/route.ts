import { z } from "zod";
import { Errors, ok, parseBody, route } from "@/server/http";
import { requirePermission } from "@/server/auth/session";
import { prisma } from "@/server/db";
import { findWikimediaCandidates, importWikimediaImage } from "@/server/assets/wikimedia";
import { actor } from "@/server/request";

async function record(id: string) {
  const r = await prisma.assetRecord.findUnique({ where: { id } });
  if (!r || r.kind === "SPORT_IMAGE") throw Errors.notFound();
  return r;
}

/** Freely licensed candidates from Wikidata/Commons for this entity (the admin must confirm one). */
export const GET = route<{ id: string }>(async (req, { params }) => {
  await requirePermission(req, "catalog:write");
  const r = await record(params.id);
  const q = new URL(req.url).searchParams.get("q")?.slice(0, 120) || r.entityName;
  return ok(await findWikimediaCandidates(r.kind, q, r.sportSlug));
});

export const POST = route<{ id: string }>(async (req, { params }) => {
  const user = await requirePermission(req, "media:upload");
  await requirePermission(req, "catalog:write");
  const r = await record(params.id);
  const { qid } = await parseBody(req, z.object({ qid: z.string().regex(/^Q\d+$/) }));
  return ok(await importWikimediaImage(r.kind, r.entityId, qid, actor(user, req)));
});
