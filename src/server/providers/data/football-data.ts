import { env } from "@/server/env";
import { addDaysUtc, dayWindows, getJson, httpsOnly, isoDay, scoreString } from "./http";
import type { CompetitionPreset, FeedParams, FetchContext, FetchResult, FixtureSide, NormalizedFixture, SportsDataProvider } from "./types";
import { ProviderError } from "./types";
import type { EventStatus } from "@/generated/prisma/client";
import { msg } from "@/lib/i18n/admin";

/**
 * football-data.org v4 — football only. Free plan (registration required): 12 top competitions
 * (Champions League, Premier League, La Liga, Bundesliga, Serie A, Ligue 1, World Cup, Euro, …),
 * 10 requests/minute, scores with a delay. Paid plans add competitions and live scores.
 */
const BASE = "https://api.football-data.org/v4";
const MAX_WINDOW_DAYS = 10; // the API rejects longer dateFrom/dateTo ranges

type FdTeam = { id: number | null; name: string | null; shortName?: string | null; tla?: string | null; crest?: string | null };
type FdMatch = {
  id: number;
  utcDate: string;
  status: string;
  minute?: number | string | null;
  matchday?: number | null;
  stage?: string | null;
  venue?: string | null;
  area?: { name?: string | null } | null;
  competition?: { id: number; name: string; code?: string | null; emblem?: string | null } | null;
  season?: { startDate?: string | null; endDate?: string | null } | null;
  homeTeam: FdTeam;
  awayTeam: FdTeam;
  score?: { fullTime?: { home: number | null; away: number | null } | null; halfTime?: { home: number | null; away: number | null } | null } | null;
};

const STATUS: Record<string, EventStatus> = {
  SCHEDULED: "SCHEDULED",
  TIMED: "SCHEDULED",
  IN_PLAY: "LIVE",
  PAUSED: "HALF_TIME",
  LIVE: "LIVE",
  SUSPENDED: "SUSPENDED",
  FINISHED: "FINISHED",
  AWARDED: "FINISHED",
  POSTPONED: "POSTPONED",
  CANCELLED: "CANCELLED",
};

function team(t: FdTeam, score: number | null | undefined): FixtureSide | null {
  if (!t?.name) return null; // knock-out ties before the draw have no teams yet
  return { externalId: String(t.id ?? t.name), name: t.name, shortName: t.tla ?? t.shortName ?? null, logoUrl: httpsOnly(t.crest), score: scoreString(score) };
}

function seasonLabel(s: FdMatch["season"]) {
  const a = s?.startDate?.slice(0, 4);
  const b = s?.endDate?.slice(0, 4);
  return a ? (b && b !== a ? `${a}-${b}` : a) : null;
}

const STAGE_LABEL: Record<string, string> = {
  LEAGUE_STAGE: "League phase",
  GROUP_STAGE: "Group stage",
  PLAYOFFS: "Play-offs",
  LAST_32: "Round of 32",
  LAST_16: "Round of 16",
  QUARTER_FINALS: "Quarter-finals",
  SEMI_FINALS: "Semi-finals",
  THIRD_PLACE: "Third place",
  FINAL: "Final",
};

export function normalizeFdMatch(m: FdMatch, fallbackCompetition: { id?: number; name?: string; emblem?: string | null }): NormalizedFixture | null {
  const startsAt = new Date(m.utcDate);
  if (Number.isNaN(startsAt.getTime())) return null;
  const status = STATUS[m.status] ?? "SCHEDULED";
  const home = team(m.homeTeam, m.score?.fullTime?.home);
  const away = team(m.awayTeam, m.score?.fullTime?.away);
  const comp = m.competition ?? fallbackCompetition;
  const stage = m.stage && m.stage !== "REGULAR_SEASON" ? (STAGE_LABEL[m.stage] ?? m.stage.replace(/_/g, " ").toLowerCase()) : null;
  return {
    externalId: String(m.id),
    title: home && away ? `${home.name} vs ${away.name}` : `${comp?.name ?? "Match"} — ${stage ?? "TBD"}`,
    startsAt,
    status,
    statusDetail: status === "LIVE" && m.minute != null ? `${m.minute}'` : null,
    venue: m.venue ?? null,
    round: stage ?? (m.matchday ? `Matchday ${m.matchday}` : null),
    competition: { externalId: String(comp?.id ?? "unknown"), name: comp?.name ?? "Unknown competition", country: m.area?.name ?? null, logoUrl: httpsOnly(comp && "emblem" in comp ? comp.emblem : null), season: seasonLabel(m.season) },
    home,
    away,
    participantKind: "team",
  };
}

export const footballDataProvider: SportsDataProvider = {
  info: {
    id: "football-data",
    label: "football-data.org",
    website: "https://www.football-data.org",
    docsUrl: "https://docs.football-data.org/general/v4/index.html",
    signupUrl: "https://www.football-data.org/client/register",
    keyEnv: "FOOTBALL_DATA_API_KEY",
    keyRequired: true,
    sports: ["football"],
    dataTypes: ["fixtures", "results", "scores", "teams", "crests"],
    freeTier: msg("Free registration: 12 competitions (incl. Champions League, Premier League, La Liga, Bundesliga, Serie A, Ligue 1, World Cup, Euro), 10 requests/minute, delayed scores."),
    paidTier: msg("Paid plans (from about €49/month per third-party comparisons — check the official pricing page): more competitions, live scores, higher limits."),
    limitations: [msg("Football only."), msg("No video."), msg("Free tier scores are delayed; no live minute."), msg("Europa League and many cups need a paid plan.")],
    minIntervalMinutes: 2,
    attribution: "Football data provided by the Football-Data.org API",
  },
  presets: [
    { ref: "CL", name: "UEFA Champions League", sport: "football", note: msg("free tier") },
    { ref: "PL", name: "Premier League", sport: "football", note: msg("free tier") },
    { ref: "PD", name: "La Liga (Primera División)", sport: "football", note: msg("free tier") },
    { ref: "BL1", name: "Bundesliga", sport: "football", note: msg("free tier") },
    { ref: "SA", name: "Serie A", sport: "football", note: msg("free tier") },
    { ref: "FL1", name: "Ligue 1", sport: "football", note: msg("free tier") },
    { ref: "WC", name: "FIFA World Cup", sport: "football", note: msg("free tier") },
    { ref: "EC", name: "European Championship", sport: "football", note: msg("free tier") },
    { ref: "DED", name: "Eredivisie", sport: "football", note: msg("free tier") },
    { ref: "PPL", name: "Primeira Liga", sport: "football", note: msg("free tier") },
    { ref: "ELC", name: "EFL Championship", sport: "football", note: msg("free tier") },
    { ref: "BSA", name: "Campeonato Brasileiro Série A", sport: "football", note: msg("free tier") },
    { ref: "EL", name: "UEFA Europa League", sport: "football", note: msg("paid plan") },
  ] satisfies CompetitionPreset[],
  isConfigured: () => Boolean(env().FOOTBALL_DATA_API_KEY),
  configurationNote: () => (env().FOOTBALL_DATA_API_KEY ? msg("API key configured (FOOTBALL_DATA_API_KEY).") : msg("Not configured — register for a free key and set FOOTBALL_DATA_API_KEY.")),

  async fetchFixtures(feed: FeedParams, ctx: FetchContext): Promise<FetchResult> {
    const key = env().FOOTBALL_DATA_API_KEY;
    if (!key) throw new ProviderError("football-data: FOOTBALL_DATA_API_KEY is not set", "football-data");
    const code = encodeURIComponent(feed.competitionRef.trim().toUpperCase());
    const windows = dayWindows(addDaysUtc(ctx.now, -feed.daysBack), addDaysUtc(ctx.now, feed.daysAhead), MAX_WINDOW_DAYS);
    const fixtures: NormalizedFixture[] = [];
    let requests = 0;
    for (const [from, to] of windows) {
      const qs = new URLSearchParams({ dateFrom: isoDay(from), dateTo: isoDay(to) });
      if (feed.season) qs.set("season", feed.season);
      const r = await getJson<{ competition?: { id: number; name: string; emblem?: string | null }; matches?: FdMatch[] }>("football-data", ctx.fetch, `${BASE}/competitions/${code}/matches?${qs}`, { "X-Auth-Token": key });
      requests++;
      for (const m of r.matches ?? []) {
        const f = normalizeFdMatch(m, r.competition ?? {});
        if (f) fixtures.push(f);
      }
    }
    return { fixtures, requests, warnings: [] };
  },
};
