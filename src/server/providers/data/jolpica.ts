import { addDaysUtc, getJson } from "./http";
import { EXPECTED_MINUTES } from "./status";
import type { CompetitionPreset, FeedParams, FetchContext, FetchResult, NormalizedFixture, SportsDataProvider } from "./types";
import { msg } from "@/lib/i18n/admin";

/**
 * Jolpica-F1 (https://github.com/jolpica/jolpica-f1) — the community successor of the Ergast API.
 * Full Formula 1 calendar and results, no API key. Limits: 4 requests/s burst, 500/hour.
 * Data licence: CC BY-NC-SA 4.0 (non-commercial; commercial use needs permission from admin@jolpi.ca).
 * No live timing and no video.
 */
const BASE = "https://api.jolpi.ca/ergast/f1";

type Session = { date?: string; time?: string };
type JolpicaRace = Session & {
  season: string;
  round: string;
  raceName: string;
  url?: string;
  Circuit?: { circuitId?: string; circuitName?: string; Location?: { locality?: string; country?: string } };
  Results?: { position?: string; Driver?: { givenName?: string; familyName?: string } }[];
};
type RacesResponse = { MRData?: { RaceTable?: { Races?: JolpicaRace[] } } };

export function sessionTime(s: Session): Date | null {
  if (!s.date) return null;
  const t = s.time && /^\d\d:\d\d/.test(s.time) ? s.time.replace(/Z?$/, "Z") : "12:00:00Z";
  const d = new Date(`${s.date}T${t}`);
  return Number.isNaN(d.getTime()) ? null : d;
}

export function normalizeJolpicaRace(r: JolpicaRace, now: Date, winner?: string | null): NormalizedFixture | null {
  const startsAt = sessionTime(r);
  if (!startsAt) return null;
  const end = startsAt.getTime() + EXPECTED_MINUTES["formula-1"] * 60_000;
  const status = winner || now.getTime() > end ? "FINISHED" : startsAt > now ? "SCHEDULED" : "LIVE";
  const venue = [r.Circuit?.circuitName, r.Circuit?.Location?.locality, r.Circuit?.Location?.country].filter(Boolean).join(", ");
  return {
    externalId: `${r.season}-${r.round}`,
    title: r.raceName,
    startsAt,
    status,
    statusDetail: null,
    venue: venue || null,
    round: `Round ${r.round}`,
    competition: { externalId: "f1", name: "Formula 1", season: r.season },
    participantKind: "athlete",
    participants: [],
  };
}

export const jolpicaProvider: SportsDataProvider = {
  info: {
    id: "jolpica",
    label: "Jolpica-F1",
    website: "https://github.com/jolpica/jolpica-f1",
    docsUrl: "https://github.com/jolpica/jolpica-f1/blob/main/docs/README.md",
    signupUrl: "https://github.com/jolpica/jolpica-f1",
    keyEnv: "",
    keyRequired: false,
    sports: ["formula-1"],
    dataTypes: ["fixtures", "results"],
    freeTier: msg("No key: 4 requests/second burst, 500 requests/hour. Full Formula 1 calendar and results."),
    paidTier: msg("No paid tier. Data licence CC BY-NC-SA 4.0: commercial use needs permission."),
    limitations: [msg("No video."), msg("No live timing: races switch to finished after the expected race length."), msg("Non-commercial data licence (CC BY-NC-SA 4.0).")],
    minIntervalMinutes: 60,
    attribution: "Formula 1 data: Jolpica-F1 (CC BY-NC-SA 4.0)",
  },
  presets: [{ ref: "current", name: "Formula 1 (current season)", sport: "formula-1" }] satisfies CompetitionPreset[],
  isConfigured: () => true,
  configurationNote: () => msg("No key needed."),

  async fetchFixtures(feed: FeedParams, ctx: FetchContext): Promise<FetchResult> {
    const season = /^\d{4}$/.test(feed.season ?? "") ? feed.season! : "current";
    const races = await getJson<RacesResponse>("jolpica", ctx.fetch, `${BASE}/${season}/races.json?limit=100`);
    let requests = 1;
    const warnings: string[] = [];
    // winners of the finished races inside the window (one request for the whole season)
    const winners = new Map<string, string>();
    try {
      const results = await getJson<RacesResponse>("jolpica", ctx.fetch, `${BASE}/${season}/results/1.json?limit=100`);
      requests++;
      for (const r of results.MRData?.RaceTable?.Races ?? []) {
        const d = r.Results?.[0]?.Driver;
        if (d) winners.set(`${r.season}-${r.round}`, [d.givenName, d.familyName].filter(Boolean).join(" "));
      }
    } catch (err) {
      warnings.push(`Results: ${(err as Error).message}`);
    }
    const from = addDaysUtc(ctx.now, -feed.daysBack);
    const to = addDaysUtc(ctx.now, feed.daysAhead + 1);
    const fixtures = (races.MRData?.RaceTable?.Races ?? [])
      .map((r) => {
        const winner = winners.get(`${r.season}-${r.round}`) ?? null;
        const f = normalizeJolpicaRace(r, ctx.now, winner);
        return f && winner ? { ...f, statusDetail: `🏆 ${winner}` } : f;
      })
      .filter((f): f is NormalizedFixture => Boolean(f) && f!.startsAt >= from && f!.startsAt <= to);
    return { fixtures, requests, warnings };
  },
};
