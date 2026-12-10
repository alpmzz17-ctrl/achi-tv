import { describe, expect, it } from "vitest";
import { mapStatusCode, resolveStatus, liveDetail } from "@/server/providers/data/status";
import { normalizeTsdbEvent, parseTsdbTime } from "@/server/providers/data/thesportsdb";
import { normalizeFdMatch } from "@/server/providers/data/football-data";
import { normalizeAbGame, normalizeAfFixture, normalizeAmFight } from "@/server/providers/data/api-sports";
import { dayWindows, europeanSeasonStartYear } from "@/server/providers/data/http";
import { nextStatus } from "@/server/providers/data/sync";
import { DATA_PROVIDERS } from "@/server/providers/data/registry";

const NOW = new Date("2026-12-12T16:00:00Z");

describe("status mapping", () => {
  it("maps provider codes to ACHİ TV statuses", () => {
    expect(mapStatusCode("NS")).toBe("SCHEDULED");
    expect(mapStatusCode("2H")).toBe("LIVE");
    expect(mapStatusCode("HT")).toBe("HALF_TIME");
    expect(mapStatusCode("PAUSED")).toBe("HALF_TIME");
    expect(mapStatusCode("INT")).toBe("SUSPENDED");
    expect(mapStatusCode("SUSP")).toBe("SUSPENDED");
    expect(mapStatusCode("Q3")).toBe("LIVE");
    expect(mapStatusCode("FT")).toBe("FINISHED");
    expect(mapStatusCode("AET")).toBe("FINISHED");
    expect(mapStatusCode("PST")).toBe("POSTPONED");
    expect(mapStatusCode("CANC")).toBe("CANCELLED");
    expect(mapStatusCode("Match Finished")).toBe("FINISHED");
    expect(mapStatusCode("")).toBeNull();
    expect(mapStatusCode("???")).toBeNull();
  });

  it("falls back to kick-off time and scores when the code is unknown", () => {
    const start = new Date("2026-12-12T15:00:00Z");
    expect(resolveStatus(null, new Date("2026-12-13T15:00:00Z"), false, NOW, 115)).toBe("SCHEDULED");
    expect(resolveStatus(null, start, false, NOW, 115)).toBe("LIVE");
    expect(resolveStatus(null, new Date("2026-12-12T10:00:00Z"), true, NOW, 115)).toBe("FINISHED");
  });

  it("builds a live progress label", () => {
    expect(liveDetail("2H", 67)).toBe("67'");
    expect(liveDetail("HT")).toBeNull(); // expressed by the HALF_TIME status itself
    expect(liveDetail("Q3")).toBe("Q3");
    expect(liveDetail("FT")).toBeNull();
  });

  it("never moves a started event back to scheduled and respects manual overrides", () => {
    const started = { status: "LIVE" as const, autoStatus: true, startsAt: new Date("2026-12-12T15:00:00Z") };
    expect(nextStatus(started, "SCHEDULED", NOW)).toBe("LIVE");
    expect(nextStatus(started, "FINISHED", NOW)).toBe("FINISHED");
    expect(nextStatus({ ...started, autoStatus: false }, "FINISHED", NOW)).toBe("LIVE");
    expect(nextStatus(null, "SCHEDULED", NOW)).toBe("SCHEDULED");
    expect(nextStatus({ ...started, status: "HALF_TIME" }, "SCHEDULED", NOW)).toBe("HALF_TIME");
    expect(nextStatus({ ...started, status: "HALF_TIME" }, "LIVE", NOW)).toBe("LIVE");
  });
});

describe("TheSportsDB adapter", () => {
  it("parses UTC timestamps without a zone designator", () => {
    expect(parseTsdbTime({ strTimestamp: "2026-12-12T15:00:00" })?.toISOString()).toBe("2026-12-12T15:00:00.000Z");
    expect(parseTsdbTime({ strTimestamp: "2026-12-12T15:00:00+00:00" })?.toISOString()).toBe("2026-12-12T15:00:00.000Z");
    expect(parseTsdbTime({ dateEvent: "2026-12-12", strTime: "19:45:00" })?.toISOString()).toBe("2026-12-12T19:45:00.000Z");
  });

  it("normalizes a football fixture (real response shape)", () => {
    const f = normalizeTsdbEvent(
      {
        idEvent: "2494134",
        strEvent: "Tottenham Hotspur vs Arsenal",
        strTimestamp: "2026-12-06T16:30:00",
        strStatus: "FT",
        idLeague: "4328",
        strLeague: "English Premier League",
        strLeagueBadge: "https://r2.thesportsdb.com/images/media/league/badge/x.png",
        strSeason: "2026-2027",
        intRound: "14",
        strVenue: "Tottenham Hotspur Stadium",
        idHomeTeam: "133616",
        strHomeTeam: "Tottenham Hotspur",
        strHomeTeamBadge: "https://r2.thesportsdb.com/a.png",
        intHomeScore: "1",
        idAwayTeam: "133604",
        strAwayTeam: "Arsenal",
        strAwayTeamBadge: "http://insecure.example/b.png",
        intAwayScore: "1",
      },
      "football",
      NOW,
    )!;
    expect(f).toMatchObject({ externalId: "2494134", status: "FINISHED", round: "Round 14", venue: "Tottenham Hotspur Stadium", participantKind: "team" });
    expect(f.home).toMatchObject({ externalId: "133616", name: "Tottenham Hotspur", score: "1", logoUrl: "https://r2.thesportsdb.com/a.png" });
    expect(f.away?.logoUrl).toBeNull(); // only https images are kept
    expect(f.competition).toMatchObject({ externalId: "4328", name: "English Premier League", season: "2026-2027" });
  });

  it("treats fighters as athletes and honours postponements", () => {
    const f = normalizeTsdbEvent(
      { idEvent: "9", strEvent: "UFC 320", strTimestamp: "2026-12-20T03:00:00", strPostponed: "yes", idLeague: "4443", strLeague: "UFC", idHomeTeam: "1", strHomeTeam: "Fighter A", idAwayTeam: "2", strAwayTeam: "Fighter B" },
      "ufc",
      NOW,
    )!;
    expect(f.status).toBe("POSTPONED");
    expect(f.participantKind).toBe("athlete");
    expect(f.participants?.map((p) => p.name)).toEqual(["Fighter A", "Fighter B"]);
    expect(f.home).toBeUndefined();
  });
});

describe("football-data.org adapter", () => {
  it("normalizes a live match", () => {
    const f = normalizeFdMatch(
      {
        id: 501,
        utcDate: "2026-12-12T15:00:00Z",
        status: "IN_PLAY",
        minute: 58,
        matchday: 16,
        stage: "REGULAR_SEASON",
        area: { name: "England" },
        competition: { id: 2021, name: "Premier League", emblem: "https://crests.football-data.org/PL.png" },
        season: { startDate: "2026-08-15", endDate: "2027-05-23" },
        homeTeam: { id: 57, name: "Arsenal FC", tla: "ARS", crest: "https://crests.football-data.org/57.png" },
        awayTeam: { id: 61, name: "Chelsea FC", tla: "CHE", crest: "https://crests.football-data.org/61.png" },
        score: { fullTime: { home: 2, away: 1 } },
      },
      {},
    )!;
    expect(f).toMatchObject({ externalId: "501", status: "LIVE", statusDetail: "58'", round: "Matchday 16", title: "Arsenal FC vs Chelsea FC" });
    expect(f.home).toMatchObject({ shortName: "ARS", score: "2" });
    expect(f.competition).toMatchObject({ externalId: "2021", country: "England", season: "2026-2027" });
  });

  it("keeps knock-out ties without teams and labels the stage", () => {
    const f = normalizeFdMatch(
      { id: 9, utcDate: "2027-05-29T19:00:00Z", status: "TIMED", stage: "FINAL", homeTeam: { id: null, name: null }, awayTeam: { id: null, name: null } },
      { id: 2001, name: "UEFA Champions League" },
    )!;
    expect(f).toMatchObject({ status: "SCHEDULED", round: "Final", title: "UEFA Champions League — Final", home: null, away: null });
  });
});

describe("API-SPORTS adapter", () => {
  it("normalizes football fixtures with the live minute", () => {
    const f = normalizeAfFixture(
      {
        fixture: { id: 1, date: "2026-12-12T15:00:00+00:00", venue: { name: "Anfield", city: "Liverpool" }, status: { short: "2H", elapsed: 71 } },
        league: { id: 39, name: "Premier League", country: "England", logo: "https://media.api-sports.io/football/leagues/39.png", season: 2026, round: "Regular Season - 16" },
        teams: { home: { id: 40, name: "Liverpool" }, away: { id: 50, name: "Manchester City" } },
        goals: { home: 3, away: 0 },
      },
      NOW,
    )!;
    expect(f).toMatchObject({ externalId: "football:1", status: "LIVE", statusDetail: "71'", venue: "Anfield, Liverpool", round: "Regular Season - 16" });
    expect(f.competition).toMatchObject({ externalId: "football:39", season: "2026-2027" });
    expect([f.home?.score, f.away?.score]).toEqual(["3", "0"]);
  });

  it("normalizes basketball games and MMA fights", () => {
    const g = normalizeAbGame(
      { id: 7, date: "2026-12-12T00:30:00+00:00", status: { short: "FT" }, league: { id: 12, name: "NBA", season: "2026-2027" }, teams: { home: { id: 1, name: "Lakers" }, away: { id: 2, name: "Celtics" } }, scores: { home: { total: 110 }, away: { total: 104 } } },
      NOW,
    )!;
    expect(g).toMatchObject({ externalId: "basketball:7", status: "FINISHED", title: "Lakers vs Celtics" });
    const m = normalizeAmFight(
      { id: 3, date: "2026-12-13T03:00:00+00:00", slug: "UFC Fight Night: A vs B", category: "Lightweight", status: { short: "NS" }, fighters: { first: { id: 10, name: "A" }, second: { id: 11, name: "B" } } },
      NOW,
    )!;
    expect(m).toMatchObject({ externalId: "mma:3", status: "SCHEDULED", participantKind: "athlete", round: "Lightweight" });
    expect(m.competition.name).toBe("UFC Fight Night: A vs B");
  });
});

describe("provider helpers", () => {
  it("splits long date ranges into provider-sized windows", () => {
    const w = dayWindows(new Date("2026-12-01T00:00:00Z"), new Date("2026-12-25T00:00:00Z"), 10);
    expect(w.map(([a, b]) => [a.toISOString().slice(0, 10), b.toISOString().slice(0, 10)])).toEqual([
      ["2026-12-01", "2026-12-10"],
      ["2026-12-11", "2026-12-20"],
      ["2026-12-21", "2026-12-25"],
    ]);
  });

  it("computes the current European season", () => {
    expect(europeanSeasonStartYear(new Date("2026-12-10T00:00:00Z"))).toBe(2026);
    expect(europeanSeasonStartYear(new Date("2027-03-01T00:00:00Z"))).toBe(2026);
    expect(europeanSeasonStartYear(new Date("2027-07-01T00:00:00Z"))).toBe(2027);
  });

  it("documents every provider (env var, limits, attribution, presets)", () => {
    for (const p of Object.values(DATA_PROVIDERS)) {
      // keyless providers (Jolpica-F1) have no env var
      expect(p.info.keyEnv).toMatch(p.info.keyRequired ? /^[A-Z_]+$/ : /^[A-Z_]*$/);
      expect(p.info.freeTier.length).toBeGreaterThan(10);
      expect(p.info.attribution.length).toBeGreaterThan(5);
      expect(p.presets.length).toBeGreaterThan(0);
      for (const preset of p.presets) expect(p.info.sports).toContain(preset.sport);
    }
  });
});
