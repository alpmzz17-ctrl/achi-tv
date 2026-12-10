import { env } from "@/server/env";
import { addDaysUtc, getJson, httpsOnly, scoreString } from "./http";
import { EXPECTED_MINUTES, liveDetail, resolveStatus } from "./status";
import type { CompetitionPreset, FeedParams, FetchContext, FetchResult, FixtureSide, NormalizedFixture, SportsDataProvider } from "./types";
import { msg } from "@/lib/i18n/admin";

/**
 * TheSportsDB (https://www.thesportsdb.com) — community sports database covering football, MMA/UFC,
 * tennis, basketball, motorsport, boxing, volleyball and more.
 *
 * Free key "123" (public, documented): 30 requests/min, but list endpoints are truncated
 * (next/previous events: 1 per league). A premium key ($9/month) raises the limits (20 next/previous,
 * full seasons) and unlocks v2 livescores (2-minute updates).
 */
const BASE = "https://www.thesportsdb.com/api";
export const THESPORTSDB_FREE_KEY = "123";

const ATHLETE_SPORTS = new Set(["ufc", "boxing", "tennis"]);

type TsdbEvent = {
  idEvent: string;
  strEvent?: string | null;
  strTimestamp?: string | null;
  dateEvent?: string | null;
  strTime?: string | null;
  strStatus?: string | null;
  strPostponed?: string | null;
  strProgress?: string | null;
  idLeague?: string | null;
  strLeague?: string | null;
  strLeagueBadge?: string | null;
  strSeason?: string | null;
  strCountry?: string | null;
  intRound?: string | null;
  strVenue?: string | null;
  idHomeTeam?: string | null;
  strHomeTeam?: string | null;
  strHomeTeamBadge?: string | null;
  intHomeScore?: string | number | null;
  idAwayTeam?: string | null;
  strAwayTeam?: string | null;
  strAwayTeamBadge?: string | null;
  intAwayScore?: string | number | null;
};

function apiKey() {
  return env().THESPORTSDB_API_KEY ?? THESPORTSDB_FREE_KEY;
}

export function isPremiumKey(key = apiKey()) {
  return key !== THESPORTSDB_FREE_KEY && key !== "3";
}

/** TheSportsDB timestamps are UTC without a zone designator ("2026-12-12T15:00:00"). */
export function parseTsdbTime(e: Pick<TsdbEvent, "strTimestamp" | "dateEvent" | "strTime">): Date | null {
  const ts = e.strTimestamp?.trim();
  if (ts) {
    const d = new Date(/[zZ]|[+-]\d\d:?\d\d$/.test(ts) ? ts : `${ts}Z`);
    if (!Number.isNaN(d.getTime())) return d;
  }
  if (e.dateEvent) {
    const time = e.strTime && /^\d\d:\d\d/.test(e.strTime) ? e.strTime.slice(0, 8).padEnd(8, ":00") : "00:00:00";
    const d = new Date(`${e.dateEvent}T${time}Z`);
    if (!Number.isNaN(d.getTime())) return d;
  }
  return null;
}

function side(id: string | null | undefined, name: string | null | undefined, badge: string | null | undefined, score: unknown): FixtureSide | null {
  if (!name?.trim()) return null;
  return { externalId: id?.trim() || `name:${name.trim().toLowerCase()}`, name: name.trim(), logoUrl: httpsOnly(badge), score: scoreString(score) };
}

export function normalizeTsdbEvent(e: TsdbEvent, sport: FeedParams["sport"], now: Date): NormalizedFixture | null {
  const startsAt = parseTsdbTime(e);
  if (!startsAt || !e.idEvent) return null;
  const home = side(e.idHomeTeam, e.strHomeTeam, e.strHomeTeamBadge, e.intHomeScore);
  const away = side(e.idAwayTeam, e.strAwayTeam, e.strAwayTeamBadge, e.intAwayScore);
  const hasScore = home?.score != null && away?.score != null;
  const postponed = e.strPostponed?.toLowerCase() === "yes";
  const status = postponed ? "POSTPONED" : resolveStatus(e.strStatus, startsAt, hasScore, now, EXPECTED_MINUTES[sport] ?? 150);
  const round = Number(e.intRound);
  const athletes = ATHLETE_SPORTS.has(sport);
  const title = e.strEvent?.trim() || (home && away ? `${home.name} vs ${away.name}` : (e.strLeague ?? "Event"));
  return {
    externalId: e.idEvent,
    title,
    startsAt,
    status,
    statusDetail: status === "LIVE" ? (e.strProgress?.trim() || liveDetail(e.strStatus)) : null,
    venue: e.strVenue?.trim() || null,
    round: Number.isInteger(round) && round > 0 && round < 100 ? `Round ${round}` : null,
    competition: { externalId: e.idLeague ?? "unknown", name: e.strLeague ?? "Unknown competition", logoUrl: httpsOnly(e.strLeagueBadge), season: e.strSeason ?? null },
    participantKind: athletes ? "athlete" : "team",
    ...(athletes ? { participants: [home, away].filter((x): x is FixtureSide => Boolean(x)) } : { home, away }),
  };
}

export const theSportsDbProvider: SportsDataProvider = {
  info: {
    id: "thesportsdb",
    label: "TheSportsDB",
    website: "https://www.thesportsdb.com",
    docsUrl: "https://www.thesportsdb.com/documentation",
    signupUrl: "https://www.thesportsdb.com/pricing",
    keyEnv: "THESPORTSDB_API_KEY",
    keyRequired: false,
    sports: ["football", "ufc", "tennis", "basketball", "formula-1", "boxing", "volleyball", "other"],
    dataTypes: ["fixtures", "results", "teams", "logos", "livescores (premium)"],
    freeTier: msg("Public test key 123: 30 requests/minute. Next/previous lists are truncated to one event, so the full upcoming and last round are loaded per league."),
    paidTier: msg("Premium from $9/month: 100 requests/minute, 20 next/previous per league, full seasons, v2 livescores every 2 minutes."),
    limitations: [msg("No video."), msg("Free key: full rounds for leagues; cups, fight cards and tournaments get only the next and the previous event."), msg("Livescores require premium.")],
    minIntervalMinutes: 5,
    attribution: "Sports data: TheSportsDB.com",
  },
  presets: [
    { ref: "4480", name: "UEFA Champions League", sport: "football" },
    { ref: "4481", name: "UEFA Europa League", sport: "football" },
    { ref: "4328", name: "English Premier League", sport: "football" },
    { ref: "4335", name: "Spanish La Liga", sport: "football" },
    { ref: "4331", name: "German Bundesliga", sport: "football" },
    { ref: "4332", name: "Italian Serie A", sport: "football" },
    { ref: "4334", name: "French Ligue 1", sport: "football" },
    { ref: "4429", name: "FIFA World Cup", sport: "football" },
    { ref: "4443", name: "UFC", sport: "ufc" },
    { ref: "4464", name: "ATP World Tour", sport: "tennis" },
    { ref: "4517", name: "WTA Tour", sport: "tennis" },
    { ref: "4387", name: "NBA", sport: "basketball" },
    { ref: "4546", name: "EuroLeague Basketball", sport: "basketball" },
    { ref: "4370", name: "Formula 1", sport: "formula-1" },
    { ref: "4445", name: "Boxing", sport: "boxing" },
    { ref: "5614", name: "CEV Challenge Cup", sport: "volleyball" },
  ] satisfies CompetitionPreset[],
  isConfigured: () => true,
  configurationNote: () => (isPremiumKey() ? msg("Premium key configured (THESPORTSDB_API_KEY).") : msg("Using the public free key 123 — set THESPORTSDB_API_KEY to a premium key for full schedules and livescores.")),

  async fetchFixtures(feed: FeedParams, ctx: FetchContext): Promise<FetchResult> {
    const key = apiKey();
    const premium = isPremiumKey(key);
    const league = encodeURIComponent(feed.competitionRef.trim());
    const warnings: string[] = [];
    let requests = 0;
    const raw = new Map<string, TsdbEvent>();
    const add = (list: TsdbEvent[] | null | undefined) => (list ?? []).forEach((e) => e?.idEvent && raw.set(e.idEvent, e));

    if (premium && feed.season) {
      const r = await getJson<{ events?: TsdbEvent[] | null }>("thesportsdb", ctx.fetch, `${BASE}/v1/json/${key}/eventsseason.php?id=${league}&s=${encodeURIComponent(feed.season)}`);
      requests++;
      add(r.events);
    } else {
      const next = await getJson<{ events?: TsdbEvent[] | null }>("thesportsdb", ctx.fetch, `${BASE}/v1/json/${key}/eventsnextleague.php?id=${league}`);
      const past = await getJson<{ events?: TsdbEvent[] | null }>("thesportsdb", ctx.fetch, `${BASE}/v1/json/${key}/eventspastleague.php?id=${league}`);
      requests += 2;
      add(next.events);
      add(past.events);
      // The free key truncates list endpoints to one event, but eventsround returns the whole round:
      // load the upcoming and the last matchday in full (league competitions with numbered rounds).
      const rounds = new Map<string, string>();
      for (const e of [...(next.events ?? []), ...(past.events ?? [])]) {
        const r = Number(e?.intRound);
        if (e?.strSeason && Number.isInteger(r) && r > 0 && r < 100) rounds.set(`${e.strSeason}|${r}`, e.strSeason);
      }
      for (const [k, season] of rounds) {
        const r = k.split("|")[1];
        try {
          const round = await getJson<{ events?: TsdbEvent[] | null }>("thesportsdb", ctx.fetch, `${BASE}/v1/json/${key}/eventsround.php?id=${league}&r=${r}&s=${encodeURIComponent(season)}`);
          requests++;
          add(round.events);
        } catch (err) {
          warnings.push(`Round ${r}: ${(err as Error).message}`);
        }
      }
      if (!premium && !rounds.size) warnings.push(msg("Free key: only the next and the previous event of the league are returned."));
    }

    if (premium) {
      try {
        const live = await getJson<{ livescore?: TsdbEvent[] | null }>("thesportsdb", ctx.fetch, `${BASE}/v2/json/livescore/${league}`, { "X-API-KEY": key });
        requests++;
        for (const l of live.livescore ?? []) {
          const base = raw.get(l.idEvent);
          raw.set(l.idEvent, base ? { ...base, ...Object.fromEntries(Object.entries(l).filter(([, v]) => v !== null && v !== "")) } : l);
        }
      } catch (err) {
        warnings.push(`Livescore unavailable: ${(err as Error).message}`);
      }
    }

    const from = addDaysUtc(ctx.now, -feed.daysBack);
    const to = addDaysUtc(ctx.now, feed.daysAhead + 1);
    const fixtures = [...raw.values()]
      .map((e) => normalizeTsdbEvent(e, feed.sport, ctx.now))
      .filter((f): f is NormalizedFixture => Boolean(f) && f!.startsAt >= from && f!.startsAt <= to);
    return { fixtures, requests, warnings };
  },
};
