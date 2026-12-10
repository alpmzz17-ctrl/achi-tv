import type { AssetKind, AssetRights, MediaAsset } from "@/generated/prisma/client";
import { SPORT_PHOTO_CREDITS, UNSPLASH_LICENSE_URL, sportArtwork, sportPhotoKey } from "@/lib/sport-assets";

/**
 * Central asset registry rules. Every image the UI shows for a sport, competition, team or athlete
 * is chosen here (one rule everywhere, so an entity always shows the same image), and every image
 * gets a provenance record: where it comes from, the provider id it is mapped to, its licence basis
 * and where the file is stored.
 *
 * Priority: an image stored by ACHİ TV (admin upload or verified Wikimedia import) → the official
 * logo delivered by the sports-data provider for that provider id → a neutral placeholder.
 * Nothing is drawn or generated to imitate a club or league mark.
 */

export type ImageOrigin = "upload" | "provider" | "static" | "none";

type Upload = Pick<MediaAsset, "url" | "key"> & Partial<Pick<MediaAsset, "sourceName" | "sourceUrl" | "author" | "license" | "licenseUrl">>;

export type ImageSourceFields = {
  upload?: Upload | null;
  externalLogoUrl?: string | null;
  externalProvider?: string | null;
  externalId?: string | null;
};

export type ResolvedImage = { url: string | null; origin: ImageOrigin; provider: string | null; providerId: string | null };

/** The image to show for an entity. Used by every service that returns a crest, logo or photo. */
export function resolveEntityImage(e: ImageSourceFields): ResolvedImage {
  if (e.upload?.url) return { url: e.upload.url, origin: "upload", provider: e.externalProvider ?? null, providerId: e.externalId ?? null };
  if (e.externalLogoUrl) return { url: e.externalLogoUrl, origin: "provider", provider: e.externalProvider ?? null, providerId: e.externalId ?? null };
  return { url: null, origin: "none", provider: e.externalProvider ?? null, providerId: e.externalId ?? null };
}

/** What each sports-data provider says (or does not say) about the logos it serves. See docs/ASSETS_AUDIT.md. */
export const PROVIDER_ASSET_TERMS: Record<string, { name: string; termsUrl: string; note: string; page?: (kind: AssetKind, id: string) => string | null }> = {
  thesportsdb: {
    name: "TheSportsDB",
    termsUrl: "https://www.thesportsdb.com/docs_terms_of_use.php",
    note: "Official mark of the club/league, served by TheSportsDB. TheSportsDB grants no trademark permission; public or commercial apps need a paid TheSportsDB plan.",
    page: (kind, id) => (kind === "TEAM_CREST" ? `https://www.thesportsdb.com/team/${id}` : kind === "COMPETITION_LOGO" ? `https://www.thesportsdb.com/league/${id}` : null),
  },
  "football-data": {
    name: "football-data.org",
    termsUrl: "https://www.football-data.org/documentation/api",
    note: "Official crest served by crests.football-data.org. The provider publishes no usage terms for crests; permission not on file.",
  },
  "api-sports": {
    name: "API-SPORTS",
    termsUrl: "https://www.api-football.com/",
    note: "Official logo served by media.api-sports.io. Usage terms could not be confirmed; permission not on file.",
  },
};

/** Licence names (as Commons writes them) that allow reuse with attribution. Non-commercial (NC) and no-derivatives (ND) variants are excluded. */
export const OPEN_LICENCE = /^(cc0|cc[ -]by(?:[ -]sa)?(?:[ -][\d.]+)?(?:[ -]\w+)?$|public domain|pd\b|pd-|attribution$)/i;

export const isOpenLicence = (name: string | null | undefined) => Boolean(name && OPEN_LICENCE.test(name.trim()) && !/\b(nc|nd)\b/i.test(name));

export type AssetRecordInput = {
  kind: AssetKind;
  entityId: string;
  entityName: string;
  sportSlug: string;
  origin: ImageOrigin;
  provider: string | null;
  providerId: string | null;
  url: string | null;
  localPath: string | null;
  sourceName: string | null;
  sourceUrl: string | null;
  author: string | null;
  license: string | null;
  licenseUrl: string | null;
  rights: AssetRights;
};

type EntityForRecord = ImageSourceFields & { id: string; name: string; sport: string; icon?: string | null };

/** Builds the registry row for one entity image (pure: no I/O). */
export function assetRecord(kind: AssetKind, e: EntityForRecord): AssetRecordInput {
  const img = resolveEntityImage(e);
  const base = { kind, entityId: e.id, entityName: e.name, sportSlug: e.sport, origin: img.origin, provider: img.provider, providerId: img.providerId, url: img.url, localPath: null as string | null };

  if (img.origin === "upload" && e.upload) {
    const lic = e.upload.license ?? null;
    return {
      ...base,
      localPath: e.upload.key,
      sourceName: e.upload.sourceName ?? "Admin upload",
      sourceUrl: e.upload.sourceUrl ?? null,
      author: e.upload.author ?? null,
      license: lic,
      licenseUrl: e.upload.licenseUrl ?? null,
      rights: isOpenLicence(lic) ? "OPEN_LICENSE" : "UNKNOWN",
    };
  }
  if (img.origin === "provider") {
    const terms = img.provider ? PROVIDER_ASSET_TERMS[img.provider] : undefined;
    return {
      ...base,
      sourceName: terms?.name ?? img.provider,
      sourceUrl: (terms?.page && img.providerId ? terms.page(kind, img.providerId) : null) ?? img.url,
      author: null,
      license: terms?.note ?? "Logo delivered by a sports-data provider; permission not on file.",
      licenseUrl: terms?.termsUrl ?? null,
      rights: "TRADEMARK_UNCLEARED",
    };
  }
  if (kind === "SPORT_IMAGE") {
    // bundled sport photograph (public/assets), Unsplash License
    const key = sportPhotoKey(e.icon);
    const credit = SPORT_PHOTO_CREDITS[key];
    return {
      ...base,
      origin: "static",
      url: sportArtwork(e.icon).square,
      localPath: `public${sportArtwork(e.icon).square}`,
      sourceName: "Unsplash",
      sourceUrl: credit?.page ?? null,
      author: credit?.author ?? null,
      license: "Unsplash License",
      licenseUrl: UNSPLASH_LICENSE_URL,
      rights: "OPEN_LICENSE",
    };
  }
  return { ...base, sourceName: null, sourceUrl: null, author: null, license: null, licenseUrl: null, rights: "UNKNOWN" };
}

/** The rights that apply after an administrator's decision. */
export function effectiveRights(r: { rights: AssetRights; rightsOverride: AssetRights | null }): AssetRights {
  return r.rightsOverride ?? r.rights;
}
