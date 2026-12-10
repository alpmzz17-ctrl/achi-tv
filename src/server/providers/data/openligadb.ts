import { addDaysUtc, getJson } from "./http";
import { EXPECTED_MINUTES } from "./status";
import type { CompetitionPreset, FeedParams, FetchContext, FetchResult, NormalizedFixture, SportsDataProvider } from "./types";
import { msg } from "@/lib/i18n/admin";

/**
 * OpenLigaDB (https://www.openligadb.de) — community-maintained German football data: fixtures,
 * results and in-play goals entered by its users. No key, no published rate limit.
 * Data licence: Open Database License (ODbL) — attribution required, commercial use allowed.
 * API: https://api.openligadb.de (OpenAPI docs), GitHub: https://github.com/OpenLigaDB
 * Team crests in the feed point to Wikimedia / imgur and are NOT used (logos come from the asset registry).
 */
const BASE = "https://api.openligadb.de";

type OldbTeam = { teamId: number; teamName: string; shortName?: string };
type OldbResult = { resultTypeID: number; pointsTeam1: number; pointsTeam2: number };
type OldbGoal = { scoreTeam1: number | null; scoreTeam2: number | null; matchMinute?: number | null };
export type OldbMatch = {
  matchID: number;
  matchDateTimeUTC: string;
  leagueName?: string;
  leagueSeason?: number;
  group?: { groupName?: string; groupOrderID?: number };
  team1: OldbTeam;
  team2: OldbTeam;
  matchIsFinished: boolean;
  matchResults?: OldbResult[];
  goals?: OldbGoal[];
  location?: { locationCity?: string | null; locationStadium?: string | null } | null;
};

/** Final score (result type 2) when finished, otherwise the latest entered goal; null when unknown. */
export function oldbScore(m: OldbMatch): [string, string] | null {
  const final = m.matchResults?.find((r) => r.resultTypeID === 2);
  if (m.matchIsFinished && final) return [String(final.pointsTeam1), String(final.pointsTeam2)];
  const last = [...(m.goals ?? [])].reverse().find((g) => g.scoreTeam1 != null && g.scoreTeam2 != null);
  if (last) return [String(last.scoreTeam1), String(last.scoreTeam2)];
  const any = [...(m.matchResults ?? [])].sort((a, b) => b.resultTypeID - a.resultTypeID)[0];
  return any ? [String(any.pointsTeam1), String(any.pointsTeam2)] : null;
}

export function normalizeOldbMatch(m: OldbMatch, league: string, now: Date): NormalizedFixture | null {
  const startsAt = new Date(m.matchDateTimeUTC);
  if (Number.isNaN(startsAt.getTime())) return null;
  const score = oldbScore(m);
  const end = startsAt.getTime() + EXPECTED_MINUTES.football! * 60_000;
  // finished only when the community marked it so (or long after kick-off with a score);
  // a past match with no entered result stays "scheduled" rather than inventing a status
  const status = m.matchIsFinished
    ? "FINISHED"
    : startsAt > now
      ? "SCHEDULED"
      : now.getTime() <= end
        ? "LIVE"
        : score
          ? "FINISHED"
          : "SCHEDULED";
  const minute = status === "LIVE" ? [...(m.goals ?? [])].reverse().find((g) => g.matchMinute)?.matchMinute : null;
  const venue = [m.location?.locationStadium, m.location?.locationCity].filter(Boolean).join(", ");
  return {
    externalId: String(m.matchID),
    title: `${m.team1.teamName} vs ${m.team2.teamName}`,
    startsAt,
    status,
    statusDetail: status === "LIVE" && minute ? `${minute}'` : null,
    venue: venue || null,
    round: m.group?.groupName ?? null,
    competition: { externalId: league, name: m.leagueName?.replace(/\s+\d{4}\/\d{4}$/, "") ?? league, season: m.leagueSeason ? String(m.leagueSeason) : null },
    participantKind: "team",
    home: { externalId: String(m.team1.teamId), name: m.team1.teamName, shortName: m.team1.shortName || null, score: score?.[0] ?? null },
    away: { externalId: String(m.team2.teamId), name: m.team2.teamName, shortName: m.team2.shortName || null, score: score?.[1] ?? null },
  };
}

export const openligadbProvider: SportsDataProvider = {
  info: {
    id: "openligadb",
    label: "OpenLigaDB",
    website: "https://www.openligadb.de",
    docsUrl: "https://api.openligadb.de/index.html",
    signupUrl: "https://www.openligadb.de",
    keyEnv: "",
    keyRequired: false,
    sports: ["football"],
    dataTypes: ["fixtures", "results", "live scores"],
    freeTier: msg("No key. Community-entered fixtures, results and in-play goals for German football."),
    paidTier: msg("No paid tier. Data licence ODbL: attribution required."),
    limitations: [msg("No video."), msg("Live scores are entered by the community and can lag."), msg("German competitions only (Bundesliga, 2. Bundesliga, 3. Liga, DFB-Pokal).")],
    minIntervalMinutes: 2,
    attribution: "Football data: OpenLigaDB (ODbL)",
  },
  presets: [
    { ref: "bl1", name: "Bundesliga", sport: "football" },
    { ref: "bl2", name: "2. Bundesliga", sport: "football" },
    { ref: "bl3", name: "3. Liga", sport: "football" },
    { ref: "dfb", name: "DFB-Pokal", sport: "football" },
  ] satisfies CompetitionPreset[],
  isConfigured: () => true,
  configurationNote: () => msg("No key needed."),

  async fetchFixtures(feed: FeedParams, ctx: FetchContext): Promise<FetchResult> {
    const league = feed.competitionRef.trim().toLowerCase();
    if (!/^[a-z0-9]{2,20}$/.test(league)) throw new Error("Invalid OpenLigaDB league shortcut");
    // current matchday, plus the one before and after (3–4 requests)
    const current = await getJson<{ groupOrderID?: number }>("openligadb", ctx.fetch, `${BASE}/getcurrentgroup/${league}`);
    let requests = 1;
    const warnings: string[] = [];
    const season = /^\d{4}$/.test(feed.season ?? "") ? feed.season! : null;
    const matches: OldbMatch[] = [];
    const group = current.groupOrderID;
    if (group && season) {
      for (const g of [group - 1, group, group + 1].filter((g) => g > 0)) {
        try {
          matches.push(...(await getJson<OldbMatch[]>("openligadb", ctx.fetch, `${BASE}/getmatchdata/${league}/${season}/${g}`)));
          requests++;
        } catch (err) {
          warnings.push(`Matchday ${g}: ${(err as Error).message}`);
        }
      }
    } else {
      matches.push(...(await getJson<OldbMatch[]>("openligadb", ctx.fetch, `${BASE}/getmatchdata/${league}`)));
      requests++;
      if (!season) warnings.push("No season set: only the current matchday is loaded (set e.g. 2026 for 2026/27).");
    }
    const from = addDaysUtc(ctx.now, -feed.daysBack);
    const to = addDaysUtc(ctx.now, feed.daysAhead + 1);
    const seen = new Set<number>();
    const fixtures = matches
      .filter((m) => !seen.has(m.matchID) && seen.add(m.matchID))
      .map((m) => normalizeOldbMatch(m, league, ctx.now))
      .filter((f): f is NormalizedFixture => Boolean(f) && f!.startsAt >= from && f!.startsAt <= to);
    return { fixtures, requests, warnings };
  },
};
