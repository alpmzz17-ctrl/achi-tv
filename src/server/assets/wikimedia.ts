import type { AssetKind } from "@/generated/prisma/client";
import { prisma } from "../db";
import { Errors } from "../http";
import { invalidate, CacheNS } from "../cache";
import { storeImage } from "../storage";
import { audit } from "../services/audit";
import { refreshAssetRecord } from "./sync";
import { isOpenLicence } from "./registry";

/**
 * Verified images from Wikidata + Wikimedia Commons.
 *
 * Wikidata links a person to their portrait (P18) and a club or competition to its logo (P154);
 * Commons hosts only freely licensed or public-domain files and publishes the author and licence of
 * each. An administrator sees the candidates (label, description, licence, preview) and confirms the
 * right one, so a namesake's portrait is never attached automatically. The chosen file is copied into
 * ACHİ TV storage with its provenance (author, licence, source page).
 */

const UA = "ACHI-TV/1.0 (sports platform asset importer)";
const WIKIDATA = "https://www.wikidata.org/w/api.php";
const COMMONS = "https://commons.wikimedia.org/w/api.php";

type Fetch = typeof fetch;

export type WikimediaCandidate = {
  qid: string;
  label: string;
  description: string | null;
  file: string;
  thumbUrl: string;
  sourceUrl: string;
  author: string | null;
  license: string;
  licenseUrl: string | null;
  restrictions: string | null;
  matchesSport: boolean;
};

const SPORT_WORDS: Record<string, RegExp> = {
  football: /football|soccer/i,
  ufc: /mixed martial|mma|ufc|fighter/i,
  boxing: /boxer|boxing/i,
  tennis: /tennis/i,
  basketball: /basketball|nba/i,
  volleyball: /volleyball/i,
  "formula-1": /formula|racing driver|grand prix|motor/i,
};

export function stripHtml(s: string | null | undefined) {
  if (!s) return null;
  const text = s.replace(/<[^>]*>/g, " ").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#0?39;/g, "'").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();
  return text || null;
}

async function getJson<T>(fetchImpl: Fetch, url: string): Promise<T> {
  const res = await fetchImpl(url, { headers: { "User-Agent": UA, Accept: "application/json" }, signal: AbortSignal.timeout(20_000) });
  if (!res.ok) throw Errors.unavailable(`Wikimedia request failed (HTTP ${res.status})`);
  return (await res.json()) as T;
}

type Claim = { mainsnak?: { datavalue?: { value?: unknown } } };
type WdEntity = { id: string; labels?: Record<string, { value: string }>; descriptions?: Record<string, { value: string }>; claims?: Record<string, Claim[]> };
type Ext = Record<string, { value?: string } | undefined>;
type ImageInfo = { thumburl?: string; url?: string; descriptionurl?: string; extmetadata?: Ext };

const property = (kind: AssetKind) => (kind === "ATHLETE_PHOTO" ? "P18" : "P154");

async function entities(fetchImpl: Fetch, ids: string[]) {
  if (!ids.length) return [] as WdEntity[];
  const r = await getJson<{ entities?: Record<string, WdEntity> }>(fetchImpl, `${WIKIDATA}?action=wbgetentities&format=json&props=labels|descriptions|claims&languages=en|mul&ids=${ids.join("|")}`);
  return Object.values(r.entities ?? {});
}

async function commonsInfo(fetchImpl: Fetch, files: string[]) {
  const out = new Map<string, ImageInfo>();
  if (!files.length) return out;
  const titles = files.map((f) => `File:${f}`).join("|");
  const r = await getJson<{ query?: { normalized?: { from: string; to: string }[]; pages?: Record<string, { title: string; imageinfo?: ImageInfo[] }> } }>(
    fetchImpl,
    `${COMMONS}?action=query&format=json&prop=imageinfo&iiprop=url|extmetadata&iiurlwidth=640&titles=${encodeURIComponent(titles)}`,
  );
  const back = new Map((r.query?.normalized ?? []).map((n) => [n.to, n.from]));
  for (const p of Object.values(r.query?.pages ?? {})) {
    const original = (back.get(p.title) ?? p.title).replace(/^File:/, "");
    if (p.imageinfo?.[0]) out.set(original, p.imageinfo[0]);
  }
  return out;
}

function toCandidate(e: WdEntity, file: string, info: ImageInfo, sport: string): WikimediaCandidate | null {
  const ext = info.extmetadata ?? {};
  const license = stripHtml(ext.LicenseShortName?.value) ?? stripHtml(ext.UsageTerms?.value);
  if (!license || ext.NonFree?.value === "true" || !isOpenLicence(license)) return null;
  const thumbUrl = info.thumburl ?? info.url;
  if (!thumbUrl) return null;
  const description = e.descriptions?.en?.value ?? null;
  return {
    qid: e.id,
    // Wikidata keeps many names only as the language-neutral "mul" label
    label: e.labels?.en?.value ?? e.labels?.mul?.value ?? e.id,
    description,
    file,
    thumbUrl,
    sourceUrl: info.descriptionurl ?? `https://commons.wikimedia.org/wiki/File:${encodeURIComponent(file)}`,
    author: stripHtml(ext.Artist?.value),
    license,
    licenseUrl: ext.LicenseUrl?.value ?? null,
    restrictions: stripHtml(ext.Restrictions?.value),
    matchesSport: Boolean(SPORT_WORDS[sport]?.test(description ?? "")),
  };
}

/** Candidates for an entity name. Only items that have a freely licensed image on Commons are returned. */
export async function findWikimediaCandidates(kind: AssetKind, name: string, sport: string, fetchImpl: Fetch = fetch): Promise<WikimediaCandidate[]> {
  if (kind === "SPORT_IMAGE") return [];
  const q = name.trim();
  if (q.length < 2) return [];
  const search = await getJson<{ search?: { id: string }[] }>(fetchImpl, `${WIKIDATA}?action=wbsearchentities&format=json&type=item&language=en&uselang=en&limit=8&search=${encodeURIComponent(q)}`);
  const ents = await entities(fetchImpl, (search.search ?? []).map((s) => s.id));
  const withFile = ents
    .map((e) => ({ e, file: e.claims?.[property(kind)]?.[0]?.mainsnak?.datavalue?.value }))
    .filter((x): x is { e: WdEntity; file: string } => typeof x.file === "string");
  const infos = await commonsInfo(fetchImpl, withFile.map((x) => x.file));
  return withFile
    .map(({ e, file }) => (infos.get(file) ? toCandidate(e, file, infos.get(file)!, sport) : null))
    .filter((c): c is WikimediaCandidate => Boolean(c))
    .sort((a, b) => Number(b.matchesSport) - Number(a.matchesSport));
}

async function loadEntity(kind: AssetKind, id: string) {
  if (kind === "TEAM_CREST") {
    const t = await prisma.team.findUnique({ where: { id }, include: { sport: true } });
    return t && { name: t.name, sport: t.sport.slug };
  }
  if (kind === "COMPETITION_LOGO") {
    const c = await prisma.competition.findUnique({ where: { id }, include: { sport: true } });
    return c && { name: c.name, sport: c.sport.slug };
  }
  if (kind === "ATHLETE_PHOTO") {
    const a = await prisma.athlete.findUnique({ where: { id }, include: { sport: true } });
    return a && { name: a.name, sport: a.sport.slug };
  }
  return null;
}

/** Copies the confirmed Commons file into storage and attaches it to the entity. */
export async function importWikimediaImage(kind: AssetKind, entityId: string, qid: string, actor: { id: string; ip?: string | null }, fetchImpl: Fetch = fetch) {
  if (!/^Q\d+$/.test(qid)) throw Errors.badRequest("Invalid Wikidata id");
  const entity = await loadEntity(kind, entityId);
  if (!entity) throw Errors.notFound("Entity not found");

  // Re-resolve on the server: the client only sends the Wikidata id.
  const [e] = await entities(fetchImpl, [qid]);
  const file = e?.claims?.[property(kind)]?.[0]?.mainsnak?.datavalue?.value;
  if (!e || typeof file !== "string") throw Errors.badRequest("This Wikidata item has no image for this kind of asset");
  const info = (await commonsInfo(fetchImpl, [file])).get(file);
  const candidate = info ? toCandidate(e, file, info, entity.sport) : null;
  if (!candidate) throw Errors.badRequest("The Commons file has no free licence recorded");

  const res = await fetchImpl(candidate.thumbUrl, { headers: { "User-Agent": UA }, signal: AbortSignal.timeout(30_000) });
  if (!res.ok) throw Errors.unavailable(`Image download failed (HTTP ${res.status})`);
  const media = await storeImage(Buffer.from(await res.arrayBuffer()), {
    uploadedById: actor.id,
    alt: entity.name,
    maxWidth: 800,
    provenance: {
      sourceName: `Wikimedia Commons · Wikidata ${qid}`,
      sourceUrl: candidate.sourceUrl,
      author: candidate.author?.slice(0, 300) ?? null,
      license: candidate.license,
      licenseUrl: candidate.licenseUrl,
    },
  });

  if (kind === "TEAM_CREST") await prisma.team.update({ where: { id: entityId }, data: { logoId: media.id } });
  else if (kind === "COMPETITION_LOGO") await prisma.competition.update({ where: { id: entityId }, data: { logoId: media.id } });
  else await prisma.athlete.update({ where: { id: entityId }, data: { photoId: media.id } });

  await invalidate(CacheNS.events);
  await refreshAssetRecord(kind, entityId);
  await audit({ actorId: actor.id, action: "asset.import", entityType: kind, entityId, summary: `${entity.name} ← ${qid} (${candidate.license})`, ip: actor.ip });
  return { mediaId: media.id, url: media.url, license: candidate.license, author: candidate.author, sourceUrl: candidate.sourceUrl };
}
