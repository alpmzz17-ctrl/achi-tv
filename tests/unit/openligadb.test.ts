import { describe, expect, it, vi } from "vitest";
import { normalizeOldbMatch, openligadbProvider, type OldbMatch } from "@/server/providers/data/openligadb";

const base: OldbMatch = {
  matchID: 77001,
  matchDateTimeUTC: "2026-12-12T14:30:00Z",
  leagueName: "1. Fußball-Bundesliga 2026/2027",
  leagueSeason: 2026,
  group: { groupName: "14. Spieltag", groupOrderID: 14 },
  team1: { teamId: 7, teamName: "Borussia Dortmund", shortName: "BVB" },
  team2: { teamId: 95, teamName: "FC Augsburg", shortName: "FCA" },
  matchIsFinished: false,
  matchResults: [],
  goals: [],
};

describe("OpenLigaDB adapter", () => {
  it("maps a finished match to its final result", () => {
    const f = normalizeOldbMatch(
      { ...base, matchIsFinished: true, matchResults: [{ resultTypeID: 1, pointsTeam1: 1, pointsTeam2: 0 }, { resultTypeID: 2, pointsTeam1: 2, pointsTeam2: 1 }] },
      "bl1",
      new Date("2026-12-12T18:00:00Z"),
    )!;
    expect(f.status).toBe("FINISHED");
    expect([f.home?.score, f.away?.score]).toEqual(["2", "1"]);
    expect(f.competition.name).toBe("1. Fußball-Bundesliga");
    expect(f.round).toBe("14. Spieltag");
  });

  it("shows the latest entered goal while live", () => {
    const f = normalizeOldbMatch({ ...base, goals: [{ scoreTeam1: 1, scoreTeam2: 0, matchMinute: 12 }, { scoreTeam1: 1, scoreTeam2: 1, matchMinute: 54 }] }, "bl1", new Date("2026-12-12T15:30:00Z"))!;
    expect(f.status).toBe("LIVE");
    expect(f.statusDetail).toBe("54'");
    expect([f.home?.score, f.away?.score]).toEqual(["1", "1"]);
  });

  it("never invents a score or a result", () => {
    const live = normalizeOldbMatch(base, "bl1", new Date("2026-12-12T15:00:00Z"))!;
    expect(live.home?.score).toBeNull();
    const stale = normalizeOldbMatch(base, "bl1", new Date("2026-12-13T15:00:00Z"))!;
    expect(stale.status).toBe("SCHEDULED");
  });

  it("loads the previous, current and next matchday", async () => {
    const urls: string[] = [];
    const fetchImpl = vi.fn(async (url: string) => {
      urls.push(url);
      return new Response(JSON.stringify(url.includes("getcurrentgroup") ? { groupOrderID: 14 } : [base]), { status: 200, headers: { "content-type": "application/json" } });
    });
    const res = await openligadbProvider.fetchFixtures(
      { competitionRef: "bl1", season: "2026", sport: "football", daysBack: 7, daysAhead: 14 },
      { fetch: fetchImpl as unknown as typeof fetch, now: new Date("2026-12-11T00:00:00Z") },
    );
    expect(urls.slice(1)).toEqual(["https://api.openligadb.de/getmatchdata/bl1/2026/13", "https://api.openligadb.de/getmatchdata/bl1/2026/14", "https://api.openligadb.de/getmatchdata/bl1/2026/15"]);
    expect(res.requests).toBe(4);
    expect(res.fixtures).toHaveLength(1); // de-duplicated
  });
});
