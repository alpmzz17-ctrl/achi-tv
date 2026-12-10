import type { EventStatus } from "@/generated/prisma/client";

/**
 * Maps the short status codes used by TheSportsDB and API-SPORTS (they share most codes) to the
 * five ACHİ TV statuses. Unknown codes fall back to time/score heuristics in `resolveStatus`.
 */
const LIVE = new Set([
  "1H", "HT", "2H", "ET", "BT", "P", "LIVE", "INT", "SUSP", "IN PLAY", "INPLAY", "IN_PLAY", "PAUSED",
  "Q1", "Q2", "Q3", "Q4", "OT", "BT", "P1", "P2", "P3", "PT",
  // MMA / combat: intros, pre-fight, end of round
  "IN", "PF", "EOR",
  // TheSportsDB long forms
  "FIRST HALF", "SECOND HALF", "HALFTIME", "HALF TIME", "EXTRA TIME", "PENALTY IN PROGRESS", "IN PROGRESS",
]);
const FINISHED = new Set(["FT", "AET", "PEN", "AOT", "AP", "AW", "AWD", "WO", "FINISHED", "MATCH FINISHED", "ENDED", "FINAL", "AWARDED", "AFTER OVER TIME", "AFTER PENALTIES"]);
const POSTPONED = new Set(["PST", "POST", "POSTPONED", "MATCH POSTPONED", "TBD"]);
const CANCELLED = new Set(["CANC", "ABD", "CANCELLED", "CANCELED", "MATCH CANCELLED", "ABANDONED", "MATCH ABANDONED"]);
const SCHEDULED = new Set(["NS", "NOT STARTED", "SCHEDULED", "TIMED", ""]);

export function mapStatusCode(code: string | null | undefined): EventStatus | null {
  const c = (code ?? "").trim().toUpperCase();
  if (SCHEDULED.has(c)) return c === "" ? null : "SCHEDULED";
  if (LIVE.has(c)) return "LIVE";
  if (FINISHED.has(c)) return "FINISHED";
  if (CANCELLED.has(c)) return "CANCELLED";
  if (POSTPONED.has(c)) return c === "TBD" ? "SCHEDULED" : "POSTPONED";
  return null;
}

/** Status codes that are worth showing next to the LIVE badge. */
export function liveDetail(code: string | null | undefined, elapsed?: number | null): string | null {
  const c = (code ?? "").trim().toUpperCase();
  if (elapsed != null && ["1H", "2H", "ET", "LIVE"].includes(c)) return `${elapsed}'`;
  if (["HT", "BT", "P", "Q1", "Q2", "Q3", "Q4", "OT", "P1", "P2", "P3", "INT", "SUSP", "EOR"].includes(c)) return c;
  return null;
}

/**
 * Final status for a fixture: the provider code when recognised, otherwise derived from the kick-off
 * time and whether a score exists (free tiers often omit live statuses).
 */
export function resolveStatus(code: string | null | undefined, startsAt: Date, hasScore: boolean, now: Date, expectedMinutes: number): EventStatus {
  const mapped = mapStatusCode(code);
  if (mapped) return mapped;
  if (startsAt > now) return "SCHEDULED";
  const end = startsAt.getTime() + expectedMinutes * 60_000;
  if (now.getTime() > end) return hasScore ? "FINISHED" : "SCHEDULED";
  return "LIVE";
}

/** Typical duration per sport (minutes) — used for endsAt estimates and status heuristics. */
export const EXPECTED_MINUTES: Record<string, number> = {
  football: 115,
  basketball: 150,
  volleyball: 120,
  tennis: 180,
  ufc: 300,
  boxing: 240,
  "formula-1": 120,
  other: 150,
};
