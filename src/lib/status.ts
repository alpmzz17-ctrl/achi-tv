/**
 * Centralized event-status model shared by the server, website, Mini App, admin and bot.
 * The database stores these codes; every surface translates them with `t.status[code]`
 * (see the dictionaries) — never by rewriting words in components.
 */
export const EVENT_STATUSES = ["SCHEDULED", "LIVE", "HALF_TIME", "SUSPENDED", "FINISHED", "POSTPONED", "CANCELLED"] as const;
export type EventStatus = (typeof EVENT_STATUSES)[number];

/** In play right now (shown with the live badge, refreshed often). */
export const IN_PLAY_STATUSES = ["LIVE", "HALF_TIME"] as const satisfies readonly EventStatus[];
/** Started and not over yet (playback allowed, never moved back to SCHEDULED). */
export const ONGOING_STATUSES = ["LIVE", "HALF_TIME", "SUSPENDED"] as const satisfies readonly EventStatus[];
/** Visible in "upcoming / featured" lists. */
export const OPEN_STATUSES = ["SCHEDULED", "LIVE", "HALF_TIME", "SUSPENDED", "POSTPONED"] as const satisfies readonly EventStatus[];

export function isInPlay(s: string): boolean {
  return (IN_PLAY_STATUSES as readonly string[]).includes(s);
}

export function isOngoing(s: string): boolean {
  return (ONGOING_STATUSES as readonly string[]).includes(s);
}

/** A score is meaningful once the event has started (and for finished events). */
export function showsScore(s: string): boolean {
  return isOngoing(s) || s === "FINISHED";
}

export function isEventStatus(v: unknown): v is EventStatus {
  return typeof v === "string" && (EVENT_STATUSES as readonly string[]).includes(v);
}
