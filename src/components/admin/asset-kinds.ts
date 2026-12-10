import { msg } from "@/lib/i18n/admin";

/** Shared by the server page and the client table (kept out of the "use client" module on purpose). */
export const ASSET_KIND_LABEL = {
  SPORT_IMAGE: msg("Sport image"),
  COMPETITION_LOGO: msg("Competition logo"),
  TEAM_CREST: msg("Team crest"),
  ATHLETE_PHOTO: msg("Athlete photo"),
} as const;

export type AssetKindKey = keyof typeof ASSET_KIND_LABEL;
export const ASSET_KINDS = Object.keys(ASSET_KIND_LABEL) as AssetKindKey[];
