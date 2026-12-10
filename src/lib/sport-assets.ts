/**
 * Static artwork for sport categories (see ASSETS.md for sources and licenses).
 *
 * Icon keys are stored on SportCategory.icon. Each key maps to a Phosphor duotone glyph
 * (exported to /assets/icons/sports/<key>.svg) and to a licensed photograph used for
 * category cards, event thumbnails and banners when no image was uploaded in the admin.
 */
export const SPORT_ICON_GLYPHS = {
  football: "soccer-ball-duotone",
  mma: "hand-fist-duotone",
  tennis: "tennis-ball-duotone",
  basketball: "basketball-duotone",
  volleyball: "volleyball-duotone",
  boxing: "boxing-glove-duotone",
  motorsport: "flag-checkered-duotone",
  "american-football": "football-duotone",
  hockey: "hockey-duotone",
  cricket: "cricket-duotone",
  baseball: "baseball-duotone",
  golf: "golf-duotone",
  "table-tennis": "ping-pong-duotone",
  esports: "game-controller-duotone",
  trophy: "trophy-duotone",
} as const;

export type SportIconKey = keyof typeof SPORT_ICON_GLYPHS;
export const SPORT_ICON_KEYS = Object.keys(SPORT_ICON_GLYPHS) as SportIconKey[];

/** Which photograph represents each icon key. Sports without their own photo share "other". */
const PHOTO_FOR: Record<string, string> = {
  football: "football",
  mma: "mma",
  tennis: "tennis",
  basketball: "basketball",
  volleyball: "volleyball",
  boxing: "boxing",
  motorsport: "motorsport",
};

export function sportPhotoKey(icon: string | null | undefined) {
  return (icon && PHOTO_FOR[icon]) || "other";
}

export const sportArtwork = (icon: string | null | undefined) => {
  const key = sportPhotoKey(icon);
  return {
    banner: `/assets/banners/${key}.webp`, // 1920x1080
    thumbnail: `/assets/thumbnails/${key}.webp`, // 768x432
    square: `/assets/sports/${key}.webp`, // 640x640
  };
};

export const sportIconUrl = (icon: string | null | undefined) =>
  `/assets/icons/sports/${icon && icon in SPORT_ICON_GLYPHS ? icon : "trophy"}.svg`;

/** Credits for the bundled sport photographs (Unsplash License, see ASSETS.md). */
export const SPORT_PHOTO_CREDITS: Record<string, { page: string; author: string }> = {
  football: { page: "https://unsplash.com/photos/high-angel-photography-of-football-stadium-70YxSTWa2Zw", author: "Mario Klassen" },
  mma: { page: "https://unsplash.com/photos/two-fighters-grappling-inside-a-cage-CtmroEwoSKY", author: "@gfrshoots" },
  tennis: { page: "https://unsplash.com/photos/a-crowded-tennis-stadium-with-a-clay-court-at-night-R7-hmmcehXA", author: "@ashwintanjore" },
  basketball: { page: "https://unsplash.com/photos/basketball-game-in-a-packed-arena-with-cheering-crowd-K1mHKvRceng", author: "@stevedimatteo" },
  boxing: { page: "https://unsplash.com/photos/boxers-sparring-in-inglewood-arena-lUK16p_JtCM", author: "@jmuniz" },
  motorsport: { page: "https://unsplash.com/photos/race-car-on-track-with-curbs-M5s9Ffs1KqU", author: "@clementdelacre" },
  volleyball: { page: "https://unsplash.com/photos/a-group-of-men-playing-a-game-of-volleyball-Iuhme32mv9I", author: "@horseratbros" },
  other: { page: "https://unsplash.com/photos/a-dark-stadium-filled-with-a-crowd-and-bright-lights-LltQTIsNbT8", author: "@leshatuman" },
};
export const UNSPLASH_LICENSE_URL = "https://unsplash.com/license";

export const HERO_ART ={ wide: "/assets/banners/hero-wide.webp", mobile: "/assets/banners/hero-mobile.webp" };
export const AMBIENT_ART = "/assets/banners/ambient.webp";
