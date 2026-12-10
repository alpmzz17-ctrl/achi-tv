import { describe, expect, it } from "vitest";
import { jolpicaProvider, normalizeJolpicaRace, sessionTime } from "@/server/providers/data/jolpica";
import { theSportsDbProvider } from "@/server/providers/data/thesportsdb";

const now = new Date("2026-12-10T12:00:00Z");
const json = (body: unknown) => new Response(JSON.stringify(body), { status: 200, headers: { "content-type": "application/json" } });

describe("Jolpica-F1 adapter", () => {
  it("parses race times in UTC", () => {
    expect(sessionTime({ date: "2026-12-06", time: "13:00:00Z" })?.toISOString()).toBe("2026-12-06T13:00:00.000Z");
    expect(sessionTime({ date: "2026-12-06" })?.toISOString()).toBe("2026-12-06T12:00:00.000Z");
    expect(sessionTime({})).toBeNull();
  });

  it("derives status from time and results", () => {
    const race = { season: "2026", round: "24", raceName: "Abu Dhabi Grand Prix", date: "2026-12-06", time: "13:00:00Z", Circuit: { circuitName: "Yas Marina Circuit", Location: { locality: "Abu Dhabi", country: "UAE" } } };
    const done = normalizeJolpicaRace(race, now)!;
    expect(done.status).toBe("FINISHED");
    expect(done.externalId).toBe("2026-24");
    expect(done.venue).toBe("Yas Marina Circuit, Abu Dhabi, UAE");
    expect(normalizeJolpicaRace({ ...race, date: "2027-03-07" }, now)!.status).toBe("SCHEDULED");
    expect(normalizeJolpicaRace({ ...race, date: "2026-12-10", time: "11:30:00Z" }, now)!.status).toBe("LIVE");
  });

  it("adds the winner and keeps only the window", async () => {
    const races = { MRData: { RaceTable: { Races: [
      { season: "2026", round: "23", raceName: "Qatar Grand Prix", date: "2026-11-29", time: "16:00:00Z" },
      { season: "2026", round: "24", raceName: "Abu Dhabi Grand Prix", date: "2026-12-06", time: "13:00:00Z" },
    ] } } };
    const results = { MRData: { RaceTable: { Races: [{ season: "2026", round: "24", raceName: "Abu Dhabi Grand Prix", Results: [{ position: "1", Driver: { givenName: "Lando", familyName: "Norris" } }] }] } } };
    const fetchStub = (async (url: string) => json(String(url).includes("/results/") ? results : races)) as unknown as typeof fetch;
    const r = await jolpicaProvider.fetchFixtures({ competitionRef: "current", sport: "formula-1", daysBack: 7, daysAhead: 30 }, { fetch: fetchStub, now });
    expect(r.fixtures.map((f) => f.title)).toEqual(["Abu Dhabi Grand Prix"]);
    expect(r.fixtures[0]!.statusDetail).toContain("Lando Norris");
    expect(r.requests).toBe(2);
  });
});

describe("TheSportsDB free key: full rounds", () => {
  it("loads the whole next and last round of a league", async () => {
    const ev = (id: string, round: string, date: string) => ({ idEvent: id, strEvent: `Match ${id}`, strTimestamp: `${date}T15:00:00`, intRound: round, strSeason: "2026-2027", idLeague: "4328", strLeague: "English Premier League", idHomeTeam: `h${id}`, strHomeTeam: `Home ${id}`, idAwayTeam: `a${id}`, strAwayTeam: `Away ${id}` });
    const calls: string[] = [];
    const fetchStub = (async (url: string) => {
      calls.push(String(url));
      if (String(url).includes("eventsnextleague")) return json({ events: [ev("1", "16", "2026-12-13")] });
      if (String(url).includes("eventspastleague")) return json({ events: [ev("2", "15", "2026-12-06")] });
      if (String(url).includes("r=16")) return json({ events: [ev("1", "16", "2026-12-13"), ev("3", "16", "2026-12-13"), ev("4", "16", "2026-12-14")] });
      if (String(url).includes("r=15")) return json({ events: [ev("2", "15", "2026-12-06"), ev("5", "15", "2026-12-07")] });
      return json({});
    }) as unknown as typeof fetch;
    const r = await theSportsDbProvider.fetchFixtures({ competitionRef: "4328", sport: "football", daysBack: 7, daysAhead: 14 }, { fetch: fetchStub, now });
    expect(r.fixtures.map((f) => f.externalId).sort()).toEqual(["1", "2", "3", "4", "5"]);
    expect(r.requests).toBe(4);
    expect(calls.some((c) => c.includes("eventsround.php?id=4328&r=16&s=2026-2027"))).toBe(true);
  });
});
