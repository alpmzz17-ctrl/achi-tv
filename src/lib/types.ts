/** DTOs shared between server and client. Never put secrets in these shapes. */

export type { EventStatus } from "./status";
import type { EventStatus } from "./status";
export type StreamHealth = "UNKNOWN" | "ONLINE" | "DEGRADED" | "OFFLINE";
export type TargetType = "EVENT" | "SPORT" | "TEAM" | "ATHLETE" | "COMPETITION";

export type SportRef = { id: string; slug: string; name: string; icon: string; accent: string | null };

export type SportDTO = SportRef & {
  imageUrl: string | null;
  sortOrder: number;
  isActive: boolean;
  liveCount?: number;
  upcomingCount?: number;
};

export type CompetitionRef = { id: string; slug: string; name: string; shortName: string | null; logoUrl?: string | null };

export type ParticipantDTO = {
  side: "HOME" | "AWAY" | "PARTICIPANT";
  name: string;
  shortName: string | null;
  logoUrl: string | null;
  score: string | null;
  teamId: string | null;
  athleteId: string | null;
  country: string | null;
};

export type EventCardDTO = {
  id: string;
  slug: string;
  title: string;
  status: EventStatus;
  /** Live progress from the data provider ("67'", "HT", "Q3"), only while LIVE. */
  statusDetail?: string | null;
  startsAt: string;
  endsAt: string | null;
  timezone: string;
  sport: SportRef;
  competition: CompetitionRef | null;
  imageUrl: string | null;
  participants: ParticipantDTO[];
  isFeatured: boolean;
  viewCount: number;
  hasStream: boolean;
  /**
   * Honest per-event video state:
   *  AVAILABLE — at least one enabled source with a valid licence (the player may be shown);
   *  PENDING   — a source is linked but disabled or its licence/credentials are not active yet;
   *  NONE      — no authorized broadcast for this event.
   */
  video: VideoAvailability;
  /** Scores/status come from a connected sports-data provider (not entered by hand). */
  liveData: boolean;
  /** Rights holders' own platforms showing this event (opened externally, never played here). */
  officialWatch: OfficialWatchDTO[];
};

export type OfficialWatchDTO = {
  platform: string;
  name: string;
  url: string;
  access: "SUBSCRIPTION" | "FREE";
  territories: string[];
};

export type VideoAvailability = "AVAILABLE" | "WAITING" | "PENDING" | "NONE";

export type SourceSummaryDTO = {
  id: string;
  label: string;
  providerName: string;
  priority: number;
  health: StreamHealth;
};

export type EventDetailDTO = EventCardDTO & {
  description: string | null;
  venue: string | null;
  round: string | null;
  sources: SourceSummaryDTO[];
  /** Credit line required by the sports-data provider that supplied this event, if any. */
  dataAttribution?: string | null;
};

/** LIVE: verified playable now · UNVERIFIED: authorized, live state not checked yet · OFFLINE: not broadcasting */
export type ChannelStatus = "LIVE" | "UNVERIFIED" | "OFFLINE";

export type ChannelDTO = {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  sport: { slug: string; name: string; icon: string | null };
  logoUrl: string | null;
  country: string;
  language: string;
  officialUrl: string;
  providerName: string;
  /** "YouTube", "Twitch", "HLS" … */
  format: string;
  rights: "OFFICIAL_EMBED" | "LICENSED";
  status: ChannelStatus;
  lastVerifiedAt: string | null;
  lastPlayedAt: string | null;
};

export type PlaybackDTO = {
  sourceId: string;
  label: string;
  providerName: string;
  /** "hls": play `url` in the HLS player; "iframe": `url` is a licensed provider's embeddable player. */
  player: "hls" | "iframe";
  url: string;
  expiresAt: string | null;
};

export type FavoriteDTO = {
  id: string;
  targetType: TargetType;
  targetId: string;
  label: string;
  slug: string | null;
  event?: EventCardDTO;
};

export type NotificationDTO = {
  id: string;
  type: string;
  title: string;
  body: string;
  url: string | null;
  readAt: string | null;
  createdAt: string;
};

export type PreferencesDTO = {
  notifyNewEvents: boolean;
  notifyStartingSoon: boolean;
  notifyLive: boolean;
  notifyStatusChange: boolean;
  notifyAnnouncements: boolean;
  telegramEnabled: boolean;
  startingSoonMinutes: number;
};

export type MeDTO = {
  id: string;
  email: string | null;
  displayName: string;
  avatarUrl: string | null;
  telegramId: string | null;
  telegramUsername: string | null;
  locale: string;
  timezone: string;
  role: string;
  permissions: string[];
};

export type SearchResultsDTO = {
  events: EventCardDTO[];
  teams: { id: string; slug: string; name: string; sport: string; logoUrl: string | null }[];
  athletes: { id: string; slug: string; name: string; sport: string; photoUrl: string | null }[];
  competitions: { id: string; slug: string; name: string; sport: string; logoUrl: string | null }[];
  sports: SportRef[];
};

export type ApiEnvelope<T> = { ok: true; data: T; meta?: Record<string, unknown> } | { ok: false; error: { code: string; message: string; details?: unknown } };
