/**
 * Rights holders' own viewing platforms. ACHİ TV does not play these streams: it links viewers to
 * the official service (they sign in / subscribe there). A link may only point at a platform's own
 * hosts listed here, so an admin cannot attach an unofficial or pirate URL to an event. Adding a
 * platform is a code change with a source for who operates it.
 */
export type PlatformAccess = "SUBSCRIPTION" | "FREE";

export type OfficialPlatform = {
  id: string;
  name: string;
  /** Who operates the service (verified source in docs/LIVE_CHANNELS_AUDIT.md §5a/§5b). */
  operator: string;
  access: PlatformAccess;
  /** Where the service is sold / available: ISO-3166 alpha-2 codes or "WORLD". */
  territories: string[];
  defaultUrl: string;
  /** Exact hostnames (no wildcards) a link may use. */
  hosts: string[];
  /** Alternatively, an https URL prefix on a shared host (e.g. the broadcaster's own YouTube channel). */
  urlPrefixes?: string[];
  /** Events of these sport slugs link to this platform automatically when no explicit link is set. */
  defaultForSports?: string[];
};

export const OFFICIAL_PLATFORMS: readonly OfficialPlatform[] = [
  {
    id: "ufc-fight-pass-uz",
    name: "UFC Fight Pass Uzbekistan",
    operator: "ORTUS LLC (official UFC Fight Pass partner in Uzbekistan)",
    access: "SUBSCRIPTION",
    territories: ["UZ"],
    defaultUrl: "https://fightpass.uz/",
    hosts: ["fightpass.uz", "www.fightpass.uz"],
    defaultForSports: ["ufc"],
  },
  {
    id: "ufc-fight-pass",
    name: "UFC Fight Pass",
    operator: "UFC (TKO Group Holdings)",
    access: "SUBSCRIPTION",
    territories: ["WORLD"],
    defaultUrl: "https://ufcfightpass.com/",
    hosts: ["ufcfightpass.com", "www.ufcfightpass.com"],
    defaultForSports: ["ufc"],
  },
  {
    id: "setanta-sports",
    name: "Setanta Sports",
    operator: "Eurasian Broadcasting Enterprise Ltd",
    access: "SUBSCRIPTION",
    // country selector on setantasports.com (checked 2026-12-11)
    territories: ["GE", "MD", "KZ", "UA", "LV", "LT", "EE", "AZ", "KG", "UZ", "TJ", "TM", "PH"],
    defaultUrl: "https://app.setantasports.com/",
    hosts: ["app.setantasports.com", "setantasports.com", "www.setantasports.com"],
  },
  {
    id: "zor-tv",
    name: "ZO'R TV",
    operator: "ZO'R TV (Uzbekistan)",
    access: "FREE",
    territories: ["UZ"],
    // the channel publishes no web player of its own; its official online outlet is its YouTube channel
    defaultUrl: "https://www.youtube.com/channel/UCisKdSbTsPt16yGuN4iNgrA/live",
    hosts: ["zortv.uz", "www.zortv.uz"],
    urlPrefixes: ["https://www.youtube.com/channel/UCisKdSbTsPt16yGuN4iNgrA", "https://www.youtube.com/@ZORTVUZ"],
  },
];

export function platformById(id: string): OfficialPlatform | undefined {
  return OFFICIAL_PLATFORMS.find((p) => p.id === id);
}

/** True when `url` is an https link on the platform's own hosts (or allowed prefixes). */
export function isOfficialPlatformUrl(platform: OfficialPlatform, url: string): boolean {
  let u: URL;
  try {
    u = new URL(url);
  } catch {
    return false;
  }
  if (u.protocol !== "https:" || u.username || u.password) return false;
  if (platform.hosts.includes(u.hostname.toLowerCase())) return true;
  const normalized = `${u.protocol}//${u.hostname.toLowerCase()}${u.pathname}`;
  return (platform.urlPrefixes ?? []).some((p) => normalized === p || normalized.startsWith(p.endsWith("/") ? p : `${p}/`));
}

export type OfficialWatchLink = { platform: string; url: string };

/**
 * Links shown for an event: the admin's explicit links, or — when there are none — the default
 * platforms for the event's sport. Unknown platforms and non-official URLs are dropped.
 */
export function resolveWatchLinks(sportSlug: string, explicit: OfficialWatchLink[], overrides: Partial<Record<string, string>> = {}): (OfficialWatchLink & { name: string; access: PlatformAccess; territories: string[] })[] {
  const chosen = explicit.length
    ? explicit
    : OFFICIAL_PLATFORMS.filter((p) => p.defaultForSports?.includes(sportSlug)).map((p) => ({ platform: p.id, url: overrides[p.id] ?? p.defaultUrl }));
  const out: (OfficialWatchLink & { name: string; access: PlatformAccess; territories: string[] })[] = [];
  for (const link of chosen) {
    const p = platformById(link.platform);
    if (!p || !isOfficialPlatformUrl(p, link.url) || out.some((o) => o.platform === p.id)) continue;
    out.push({ platform: p.id, url: link.url, name: p.name, access: p.access, territories: p.territories });
  }
  return out;
}
