import { env } from "@/server/env";
import { addDaysUtc, dayWindows, europeanSeasonStartYear, getJson, httpsOnly, isoDay, scoreString } from "./http";
import { EXPECTED_MINUTES, liveDetail, resolveStatus } from "./status";
import type { CompetitionPreset, FeedParams, FetchContext, FetchResult, FixtureSide, NormalizedFixture, SportsDataProvider } from "./types";
import { ProviderError } from "./types";
import { msg } from "@/lib/i18n/admin";

/**
 * API-SPORTS (https://api-sports.io) — one key for separate APIs per sport. This adapter uses:
 *   football   → v3.football.api-sports.io   /fixtures?league&season&from&to (live minute, scores)
 *   basketball → v1.basketball.api-sports.io /games?league&season          (NBA, EuroLeague, …)
 *   ufc/boxing → v1.mma.api-sports.io        /fights?date                  (filtered by event name)
 * Free plan: 100 requests/day per API (older seasons only on some APIs). Paid plans from ~$19/month.
 */
const HOSTS = {
  football: "https://v3.football.api-sports.io",
  basketball: "https://v1.basketball.api-sports.io",
  mma: "https://v1.mma.api-sports.io",
} as const;

type ApiEnvelope<T> = { errors?: Record<string, string> | string[]; results?: number; response?: T[] };

function key() {
  const k = env().API_SPORTS_KEY;
  if (!k) throw new ProviderError("api-sports: API_SPORTS_KEY is not set", "api-sports");
  return k;
}

async function call<T>(ctx: FetchContext, url: string): Promise<T[]> {
  const r = await getJson<ApiEnvelope<T>>("api-sports", ctx.fetch, url, { "x-apisports-key": key() });
  const errors = Array.isArray(r.errors) ? r.errors : Object.values(r.errors ?? {});
  // API-SPORTS answers HTTP 200 with an `errors` object for plan/quota problems.
  if (errors.length) throw new ProviderError(`api-sports: ${errors.join("; ").slice(0, 300)}`, "api-sports", 200, /limit|too many/i.test(errors.join(" ")));
  return r.response ?? [];
}

// ── football ──────────────────────────────────────────────────────────────
type AfFixture = {
  fixture: { id: number; date: string; venue?: { name?: string | null; city?: string | null } | null; status?: { short?: string | null; elapsed?: number | null } | null };
  league: { id: number; name: string; country?: string | null; logo?: string | null; season?: number | null; round?: string | null };
  teams: { home: { id: number; name: string; logo?: string | null }; away: { id: number; name: string; logo?: string | null } };
  goals?: { home: number | null; away: number | null } | null;
};

export function normalizeAfFixture(f: AfFixture, now: Date): NormalizedFixture | null {
  const startsAt = new Date(f.fixture.date);
  if (Number.isNaN(startsAt.getTime())) return null;
  const home: FixtureSide = { externalId: String(f.teams.home.id), name: f.teams.home.name, logoUrl: httpsOnly(f.teams.home.logo), score: scoreString(f.goals?.home) };
  const away: FixtureSide = { externalId: String(f.teams.away.id), name: f.teams.away.name, logoUrl: httpsOnly(f.teams.away.logo), score: scoreString(f.goals?.away) };
  const code = f.fixture.status?.short;
  const status = resolveStatus(code, startsAt, home.score != null, now, EXPECTED_MINUTES.football!);
  const season = f.league.season;
  return {
    externalId: `football:${f.fixture.id}`,
    title: `${home.name} vs ${away.name}`,
    startsAt,
    status,
    statusDetail: status === "LIVE" ? liveDetail(code, f.fixture.status?.elapsed) : null,
    venue: [f.fixture.venue?.name, f.fixture.venue?.city].filter(Boolean).join(", ") || null,
    round: f.league.round ?? null,
    competition: { externalId: `football:${f.league.id}`, name: f.league.name, country: f.league.country ?? null, logoUrl: httpsOnly(f.league.logo), season: season ? `${season}-${season + 1}` : null },
    home,
    away,
    participantKind: "team",
  };
}

// ── basketball ────────────────────────────────────────────────────────────
type AbGame = {
  id: number;
  date: string;
  status?: { short?: string | null; timer?: string | null } | null;
  league: { id: number; name: string; season?: string | number | null; logo?: string | null };
  country?: { name?: string | null } | null;
  teams: { home: { id: number; name: string; logo?: string | null }; away: { id: number; name: string; logo?: string | null } };
  scores?: { home?: { total?: number | null } | null; away?: { total?: number | null } | null } | null;
};

export function normalizeAbGame(g: AbGame, now: Date): NormalizedFixture | null {
  const startsAt = new Date(g.date);
  if (Number.isNaN(startsAt.getTime())) return null;
  const home: FixtureSide = { externalId: String(g.teams.home.id), name: g.teams.home.name, logoUrl: httpsOnly(g.teams.home.logo), score: scoreString(g.scores?.home?.total) };
  const away: FixtureSide = { externalId: String(g.teams.away.id), name: g.teams.away.name, logoUrl: httpsOnly(g.teams.away.logo), score: scoreString(g.scores?.away?.total) };
  const code = g.status?.short;
  const status = resolveStatus(code, startsAt, home.score != null, now, EXPECTED_MINUTES.basketball!);
  return {
    externalId: `basketball:${g.id}`,
    title: `${home.name} vs ${away.name}`,
    startsAt,
    status,
    statusDetail: status === "LIVE" ? liveDetail(code) : null,
    competition: { externalId: `basketball:${g.league.id}`, name: g.league.name, country: g.country?.name ?? null, logoUrl: httpsOnly(g.league.logo), season: g.league.season ? String(g.league.season) : null },
    home,
    away,
    participantKind: "team",
  };
}

// ── MMA ───────────────────────────────────────────────────────────────────
type AmFight = {
  id: number;
  date: string;
  slug?: string | null;
  is_main?: boolean | null;
  category?: string | null;
  status?: { short?: string | null; long?: string | null } | null;
  fighters: { first: { id: number; name: string; logo?: string | null; winner?: boolean | null }; second: { id: number; name: string; logo?: string | null; winner?: boolean | null } };
};

export function normalizeAmFight(f: AmFight, now: Date): NormalizedFixture | null {
  const startsAt = new Date(f.date);
  if (Number.isNaN(startsAt.getTime())) return null;
  const a = f.fighters.first;
  const b = f.fighters.second;
  const decided = a.winner != null || b.winner != null;
  const result = (w: boolean | null | undefined) => (w === true ? "W" : w === false && decided ? "L" : null);
  const code = f.status?.short;
  const status = resolveStatus(code, startsAt, decided, now, EXPECTED_MINUTES.ufc!);
  const card = f.slug?.trim() || "MMA";
  return {
    externalId: `mma:${f.id}`,
    title: `${card}: ${a.name} vs ${b.name}`,
    startsAt,
    status,
    statusDetail: status === "LIVE" ? liveDetail(code) : null,
    round: f.category ?? null,
    competition: { externalId: `mma:${card.toLowerCase()}`, name: card, season: String(startsAt.getUTCFullYear()) },
    participants: [
      { externalId: String(a.id), name: a.name, logoUrl: httpsOnly(a.logo), score: result(a.winner) },
      { externalId: String(b.id), name: b.name, logoUrl: httpsOnly(b.logo), score: result(b.winner) },
    ],
    participantKind: "athlete",
  };
}

function basketballSeason(now: Date) {
  const y = europeanSeasonStartYear(now);
  return `${y}-${y + 1}`;
}

export const apiSportsProvider: SportsDataProvider = {
  info: {
    id: "api-sports",
    label: "API-SPORTS",
    website: "https://api-sports.io",
    docsUrl: "https://api-sports.io/documentation/football/v3",
    signupUrl: "https://dashboard.api-football.com/register",
    keyEnv: "API_SPORTS_KEY",
    keyRequired: true,
    sports: ["football", "basketball", "ufc", "boxing"],
    dataTypes: ["fixtures", "live scores & minute", "results", "teams", "logos"],
    freeTier: msg("Free plan: 100 requests/day per sport API, no credit card. Some APIs restrict the free plan to older seasons."),
    paidTier: msg("Pro from about $19/month (7,500 requests/day), Ultra/Mega for more."),
    limitations: [msg("No video."), msg("Free quota is small: keep sync intervals long (≥ 30 min)."), msg("Each sport is a separate API with its own quota.")],
    minIntervalMinutes: 15,
    dailyRequestBudget: 90,
    attribution: "Sports data: API-SPORTS",
  },
  presets: [
    { ref: "2", name: "UEFA Champions League", sport: "football" },
    { ref: "3", name: "UEFA Europa League", sport: "football" },
    { ref: "848", name: "UEFA Conference League", sport: "football" },
    { ref: "39", name: "Premier League", sport: "football" },
    { ref: "140", name: "La Liga", sport: "football" },
    { ref: "78", name: "Bundesliga", sport: "football" },
    { ref: "135", name: "Serie A", sport: "football" },
    { ref: "61", name: "Ligue 1", sport: "football" },
    { ref: "1", name: "FIFA World Cup", sport: "football" },
    { ref: "12", name: "NBA", sport: "basketball" },
    { ref: "120", name: "EuroLeague", sport: "basketball" },
    { ref: "UFC", name: "UFC (all cards)", sport: "ufc", note: msg("ref = text filter on the card name") },
  ] satisfies CompetitionPreset[],
  isConfigured: () => Boolean(env().API_SPORTS_KEY),
  configurationNote: () => (env().API_SPORTS_KEY ? msg("API key configured (API_SPORTS_KEY).") : msg("Not configured — register for a free key and set API_SPORTS_KEY.")),

  async fetchFixtures(feed: FeedParams, ctx: FetchContext): Promise<FetchResult> {
    const ref = feed.competitionRef.trim();
    const from = addDaysUtc(ctx.now, -feed.daysBack);
    const to = addDaysUtc(ctx.now, feed.daysAhead);

    if (feed.sport === "football") {
      const season = feed.season ?? String(europeanSeasonStartYear(ctx.now));
      const qs = new URLSearchParams({ league: ref, season, from: isoDay(from), to: isoDay(to) });
      const rows = await call<AfFixture>(ctx, `${HOSTS.football}/fixtures?${qs}`);
      return { fixtures: rows.map((r) => normalizeAfFixture(r, ctx.now)).filter((x): x is NormalizedFixture => Boolean(x)), requests: 1, warnings: [] };
    }

    if (feed.sport === "basketball") {
      const qs = new URLSearchParams({ league: ref, season: feed.season ?? basketballSeason(ctx.now) });
      const rows = await call<AbGame>(ctx, `${HOSTS.basketball}/games?${qs}`);
      const fixtures = rows
        .map((r) => normalizeAbGame(r, ctx.now))
        .filter((x): x is NormalizedFixture => Boolean(x) && x!.startsAt >= from && x!.startsAt <= addDaysUtc(to, 1));
      return { fixtures, requests: 1, warnings: [] };
    }

    if (feed.sport === "ufc" || feed.sport === "boxing") {
      // One request per day; keep the window small to respect the free quota.
      const days = dayWindows(from, to, 1).slice(0, 10);
      const filter = ref.toLowerCase();
      const fixtures: NormalizedFixture[] = [];
      for (const [day] of days) {
        const rows = await call<AmFight>(ctx, `${HOSTS.mma}/fights?date=${isoDay(day)}`);
        for (const r of rows) {
          if (filter && filter !== "*" && !(r.slug ?? "").toLowerCase().includes(filter)) continue;
          const f = normalizeAmFight(r, ctx.now);
          if (f) fixtures.push(f);
        }
      }
      const warnings = days.length < dayWindows(from, to, 1).length ? ["MMA window capped at 10 days per sync to protect the quota."] : [];
      return { fixtures, requests: days.length, warnings };
    }

    throw new ProviderError(`api-sports: sport "${feed.sport}" is not supported by this adapter`, "api-sports");
  },
};
