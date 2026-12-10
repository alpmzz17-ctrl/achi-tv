import type { EventStatus } from "@/generated/prisma/client";

/**
 * Provider-independent sports-data contract.
 *
 * Every sports-data source (TheSportsDB, football-data.org, API-SPORTS, …) is wrapped in a
 * `SportsDataProvider` adapter that converts its own JSON into `NormalizedFixture`s. The sync
 * service only ever sees normalized fixtures, so providers can be added or replaced without
 * touching the database layer, the UI or the Telegram bot.
 *
 * Data providers deliver schedules, statuses and scores only — never video. Video comes from
 * licensed stream sources (see src/server/streams/providers.ts).
 */

export type ProviderId = "thesportsdb" | "football-data" | "api-sports" | "jolpica" | "openligadb";

/** Local sport category slugs (seeded in prisma/seed.ts). */
export type SportSlug = "football" | "ufc" | "tennis" | "basketball" | "volleyball" | "boxing" | "formula-1" | "efootball" | "other";

export type ExternalRef = {
  externalId: string;
  name: string;
  shortName?: string | null;
  country?: string | null;
  logoUrl?: string | null;
};

export type FixtureSide = ExternalRef & { score?: string | null };

export type NormalizedFixture = {
  externalId: string;
  title: string;
  startsAt: Date;
  status: EventStatus;
  /** Live progress label, e.g. "67'", "HT", "Q3", "R2". */
  statusDetail?: string | null;
  venue?: string | null;
  round?: string | null;
  competition: ExternalRef & { season?: string | null };
  /** Team sports: home & away. Individual sports: athletes in `participants`. Races: neither. */
  home?: FixtureSide | null;
  away?: FixtureSide | null;
  participants?: FixtureSide[];
  /** "team" → Team rows, "athlete" → Athlete rows. */
  participantKind: "team" | "athlete";
};

export type FeedParams = {
  competitionRef: string;
  season?: string | null;
  sport: SportSlug;
  daysBack: number;
  daysAhead: number;
};

export type FetchContext = {
  fetch: typeof fetch;
  now: Date;
};

export type FetchResult = {
  fixtures: NormalizedFixture[];
  /** HTTP requests spent (for quota accounting). */
  requests: number;
  /** Non-fatal notes, e.g. "free key: results limited to 1 upcoming event". */
  warnings: string[];
};

export type CompetitionPreset = {
  ref: string;
  name: string;
  sport: SportSlug;
  /** Shown in the admin UI, e.g. "free tier", "paid plan only". */
  note?: string;
};

export type ProviderInfo = {
  id: ProviderId;
  label: string;
  website: string;
  docsUrl: string;
  signupUrl: string;
  /** Environment variable holding the API key (server-side only). */
  keyEnv: string;
  /** True when the provider cannot be used at all without a key. */
  keyRequired: boolean;
  sports: SportSlug[];
  dataTypes: string[];
  freeTier: string;
  paidTier: string;
  limitations: string[];
  /** Minimum minutes between two scheduled syncs of one feed (protects free quotas). */
  minIntervalMinutes: number;
  /** Optional per-day request budget; the sync service stops before exceeding it. */
  dailyRequestBudget?: number;
  attribution: string;
};

export interface SportsDataProvider {
  info: ProviderInfo;
  presets: CompetitionPreset[];
  isConfigured(): boolean;
  /** Human-readable configuration state for the admin UI (never contains the key). */
  configurationNote(): string;
  fetchFixtures(feed: FeedParams, ctx: FetchContext): Promise<FetchResult>;
}

export class ProviderError extends Error {
  constructor(
    message: string,
    readonly provider: ProviderId,
    readonly status?: number,
    readonly retryable = false,
  ) {
    super(message);
    this.name = "ProviderError";
  }
}
