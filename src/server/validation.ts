import { z } from "zod";
import { EVENT_STATUSES } from "@/lib/status";
import { LOCALES } from "@/lib/i18n/config";

/** Request schemas shared by route handlers, the OpenAPI document and tests. */

const id = z.string().min(1).max(64);
const optionalId = id.nullable().optional();
const slug = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "lowercase letters, digits and hyphens").max(100);
// Russian is optional so content created before it was added stays valid; display falls back to English.
const localized = z.object({ uz: z.string().trim().min(1).max(200), tr: z.string().trim().min(1).max(200), en: z.string().trim().min(1).max(200), ru: z.string().trim().max(200).optional() });
const localizedLong = z.object({ uz: z.string().max(50_000), tr: z.string().max(50_000), en: z.string().max(50_000), ru: z.string().max(50_000).optional() });
const httpUrl = z.string().trim().url().max(2000).refine((u) => /^https?:\/\//.test(u), "must be http(s)");
const timeZone = z.string().max(64).refine((tz) => {
  try {
    new Intl.DateTimeFormat("en", { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}, "invalid IANA time zone");
const locale = z.enum(LOCALES);
export const targetType = z.enum(["EVENT", "SPORT", "TEAM", "ATHLETE", "COMPETITION"]);
export const eventStatus = z.enum(EVENT_STATUSES);

// ───────────── auth ─────────────
export const registerSchema = z.object({
  email: z.string().trim().email().max(254),
  password: z.string().min(8).max(200),
  displayName: z.string().trim().min(2).max(60),
  locale: locale.optional(),
});
export const loginSchema = z.object({ email: z.string().trim().email().max(254), password: z.string().min(1).max(200) });
export const telegramAuthSchema = z.union([
  z.object({ initData: z.string().min(10).max(8192) }),
  z.object({
    widget: z.object({
      id: z.union([z.number(), z.string()]),
      first_name: z.string().optional(),
      last_name: z.string().optional(),
      username: z.string().optional(),
      photo_url: z.string().optional(),
      auth_date: z.union([z.number(), z.string()]),
      hash: z.string().length(64),
    }),
  }),
]);

// ───────────── user ─────────────
export const favoriteSchema = z.object({ targetType, targetId: id });
export const subscribeSchema = z.object({ targetType, targetId: id });
export const preferencesSchema = z
  .object({
    notifyNewEvents: z.boolean(),
    notifyStartingSoon: z.boolean(),
    notifyLive: z.boolean(),
    notifyStatusChange: z.boolean(),
    notifyAnnouncements: z.boolean(),
    telegramEnabled: z.boolean(),
    startingSoonMinutes: z.number().int().min(5).max(120),
  })
  .partial();
export const profileSchema = z
  .object({
    displayName: z.string().trim().min(2).max(60),
    locale,
    timezone: timeZone,
    avatarId: optionalId,
  })
  .partial();
export const markReadSchema = z.object({ ids: z.union([z.array(id).max(200), z.literal("all")]) });
export const liveChannelInput = z.object({
  slug: z.string().trim().min(2).max(80).regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "lowercase letters, digits and dashes"),
  name: z.string().trim().min(2).max(120),
  description: z.string().trim().max(1000).nullable().optional(),
  sportId: id,
  logoUrl: httpUrl.nullable().optional().or(z.literal("")),
  logoSource: z.string().trim().max(300).nullable().optional(),
  country: z.string().trim().regex(/^([A-Za-z]{2}|INT)$/, "ISO country code or INT"),
  language: z.string().trim().regex(/^[a-z]{2,3}(-[A-Za-z]{2,4})?$/, "e.g. en, tr, pt-BR"),
  officialUrl: httpUrl,
  youtubeChannelId: z.string().trim().regex(/^UC[A-Za-z0-9_-]{22}$/, "YouTube channel id (UC…)").nullable().optional().or(z.literal("")),
  sourceId: optionalId.or(z.literal("")),
  rights: z.enum(["OFFICIAL_EMBED", "LICENSED", "PENDING", "REJECTED"]),
  rightsNote: z.string().trim().max(1000).nullable().optional(),
  isPublished: z.boolean().default(false),
  sortOrder: z.number().int().min(0).max(10_000).default(0),
});

export const playbackErrorSchema = z.object({ sourceId: optionalId, code: z.string().min(1).max(80), message: z.string().max(500).optional() });
export const viewSchema = z.object({ sourceId: optionalId });

// ───────────── public lists ─────────────
export const eventListQuery = z.object({
  sport: slug.optional(),
  competition: slug.optional(),
  status: eventStatus.optional(),
  q: z.string().max(100).optional(),
  sort: z.enum(["startTime", "popularity"]).optional(),
  from: z.coerce.date().optional(),
  to: z.coerce.date().optional(),
  featured: z
    .enum(["true", "false"])
    .optional()
    .transform((v) => v === "true"),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
  locale: locale.optional(),
});

export const takedownSchema = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(254),
  organization: z.string().trim().max(200).optional(),
  rightsHolder: z.string().trim().min(2).max(200),
  infringingUrl: httpUrl,
  description: z.string().trim().min(20).max(5000),
  sworn: z.literal(true),
});

// ───────────── admin ─────────────
export const participantInput = z
  .object({
    side: z.enum(["HOME", "AWAY", "PARTICIPANT"]),
    order: z.number().int().min(0).max(50).default(0),
    teamId: optionalId,
    athleteId: optionalId,
    displayName: z.string().trim().max(120).nullable().optional(),
    score: z.string().trim().max(20).nullable().optional(),
  })
  .refine((p) => p.teamId || p.athleteId || p.displayName, "participant needs a team, athlete or name");

export const eventStreamInput = z.object({ sourceId: id, priority: z.number().int().min(0).max(20), label: z.string().trim().max(80).nullable().optional() });

/** URL host is checked against the platform's own hosts in the service (official-platforms.ts). */
export const eventWatchLinkInput = z.object({ platform: z.string().trim().min(2).max(40), url: z.string().trim().url().max(500) });

export const eventInput = z.object({
  title: z.string().trim().min(3).max(200),
  slug: slug.optional(),
  description: z.string().trim().max(5000).nullable().optional(),
  sportId: id,
  competitionId: optionalId,
  imageId: optionalId,
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  startTime: z.string().regex(/^\d{2}:\d{2}$/),
  timezone: timeZone,
  durationMinutes: z.number().int().min(1).max(24 * 60).nullable().optional(),
  venue: z.string().trim().max(200).nullable().optional(),
  round: z.string().trim().max(100).nullable().optional(),
  status: eventStatus.default("SCHEDULED"),
  autoStatus: z.boolean().default(true),
  isPublished: z.boolean().default(false),
  isFeatured: z.boolean().default(false),
  featuredOrder: z.number().int().min(0).max(1000).default(0),
  participants: z.array(participantInput).max(40).default([]),
  streams: z.array(eventStreamInput).max(10).default([]),
  watchLinks: z.array(eventWatchLinkInput).max(8).default([]),
});
export type EventInput = z.infer<typeof eventInput>;

export const eventStatusInput = z.object({ status: eventStatus });
export const eventPublishInput = z.object({ published: z.boolean() });
export const adminEventListQuery = z.object({
  q: z.string().max(100).optional(),
  status: eventStatus.optional(),
  sport: slug.optional(),
  published: z.enum(["true", "false"]).optional(),
  archived: z.enum(["true", "false"]).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(25),
});

export const streamSourceInput = z
  .object({
    name: z.string().trim().min(2).max(120),
    providerName: z.string().trim().min(2).max(120),
    kind: z.enum(["HLS_PUBLIC", "HLS_SIGNED", "HLS_PROXY", "MUX_SIGNED", "CLOUDFLARE_SIGNED", "YOUTUBE", "EMBED"]),
    url: httpUrl.optional(),
    // HMAC secrets are short; Mux / Cloudflare RSA private keys (base64 PEM) are a few KB
    signingSecret: z.string().min(8).max(8000).optional(),
    signingOptions: z
      .object({
        tokenParam: z.string().max(40).optional(),
        expiresParam: z.string().max(40).optional(),
        ttlSeconds: z.number().int().min(30).max(86_400).optional(),
        keyId: z.string().trim().max(120).optional(),
      })
      .optional(),
    isEnabled: z.boolean().default(true),
  });
// create-time requirements (url, signing secret for HLS_SIGNED) are enforced in the stream service

export const dataFeedInput = z.object({
  name: z.string().trim().min(2).max(120),
  provider: z.enum(["thesportsdb", "football-data", "api-sports", "jolpica", "openligadb"]),
  competitionRef: z.string().trim().min(1).max(60).regex(/^[A-Za-z0-9 _:.*-]+$/, "letters, digits and _ : . - * only"),
  season: z.string().trim().max(20).regex(/^[0-9-]*$/, "e.g. 2026 or 2026-2027").nullable().optional(),
  sportId: z.string().min(1),
  competitionId: optionalId,
  isEnabled: z.boolean().default(true),
  autoPublish: z.boolean().default(true),
  syncIntervalMinutes: z.number().int().min(1).max(24 * 60).default(60),
  liveIntervalMinutes: z.number().int().min(1).max(240).default(5),
  daysBack: z.number().int().min(0).max(30).default(2),
  daysAhead: z.number().int().min(0).max(60).default(14),
});

export const licenseInput = z.object({
  licensor: z.string().trim().min(2).max(200),
  reference: z.string().trim().min(1).max(200),
  territories: z.array(z.string().trim().toUpperCase().regex(/^([A-Z]{2}|WORLD)$/)).min(1).max(250),
  validFrom: z.coerce.date(),
  validUntil: z.coerce.date().nullable().optional(),
  documentUrl: httpUrl.nullable().optional(),
  notes: z.string().max(2000).nullable().optional(),
});

export const categoryInput = z.object({
  slug,
  names: localized,
  icon: z.string().trim().min(1).max(40),
  accent: z.string().regex(/^#[0-9a-fA-F]{6}$/).nullable().optional(),
  imageId: optionalId,
  sortOrder: z.number().int().min(0).max(10_000).default(0),
  isActive: z.boolean().default(true),
});
export const reorderInput = z.object({ ids: z.array(id).min(1).max(200) });

export const competitionInput = z.object({
  slug: slug.optional(),
  name: z.string().trim().min(2).max(150),
  shortName: z.string().trim().max(40).nullable().optional(),
  country: z.string().trim().max(60).nullable().optional(),
  season: z.string().trim().max(40).nullable().optional(),
  sportId: id,
  logoId: optionalId,
  isActive: z.boolean().default(true),
});
export const teamInput = z.object({
  slug: slug.optional(),
  name: z.string().trim().min(2).max(150),
  shortName: z.string().trim().max(40).nullable().optional(),
  country: z.string().trim().max(60).nullable().optional(),
  sportId: id,
  logoId: optionalId,
});
export const athleteInput = z.object({
  slug: slug.optional(),
  name: z.string().trim().min(2).max(150),
  country: z.string().trim().max(60).nullable().optional(),
  sportId: id,
  photoId: optionalId,
});

export const adminUserUpdate = z
  .object({
    role: z.string().min(1).max(40),
    status: z.enum(["ACTIVE", "SUSPENDED"]),
    suspendReason: z.string().trim().max(300).nullable(),
  })
  .partial();
export const adminUserListQuery = z.object({
  q: z.string().max(100).optional(),
  role: z.string().max(40).optional(),
  status: z.enum(["ACTIVE", "SUSPENDED"]).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(25),
});

export const announcementInput = z.object({
  title: z.string().trim().min(2).max(200),
  body: z.string().trim().min(2).max(3000),
  linkUrl: z.string().trim().max(500).nullable().optional(),
  locale: locale.nullable().optional(),
  audienceSportId: optionalId,
  eventId: optionalId,
  scheduledAt: z.coerce.date().nullable().optional(),
  sendNow: z.boolean().default(false),
});

export const bannerInput = z.object({
  title: z.string().trim().min(2).max(200),
  subtitle: z.string().trim().max(300).nullable().optional(),
  ctaLabel: z.string().trim().max(60).nullable().optional(),
  ctaUrl: z.string().trim().max(500).nullable().optional(),
  imageId: optionalId,
  placement: z.enum(["HOME_TOP", "HOME_MIDDLE"]).default("HOME_MIDDLE"),
  isActive: z.boolean().default(true),
  sortOrder: z.number().int().min(0).max(1000).default(0),
  startsAt: z.coerce.date().nullable().optional(),
  endsAt: z.coerce.date().nullable().optional(),
});

export const contentPageInput = z.object({ title: localized, body: localizedLong, isPublished: z.boolean().default(true) });

export const settingsInput = z.object({
  hero: z.object({ mode: z.enum(["auto", "event"]), eventId: id.nullable() }).optional(),
  footerLinks: z.array(z.object({ label: z.string().trim().min(1).max(60), url: z.string().trim().min(1).max(500) })).max(20).optional(),
  socialLinks: z
    .array(z.object({ network: z.enum(["telegram", "instagram", "youtube", "x", "facebook", "tiktok"]), url: httpUrl }))
    .max(10)
    .optional(),
  playbackRequireAuth: z.boolean().optional(),
  contactEmail: z.string().trim().email().or(z.literal("")).optional(),
});

export const takedownUpdate = z.object({ status: z.enum(["RECEIVED", "IN_REVIEW", "RESOLVED", "REJECTED"]), notes: z.string().max(3000).nullable().optional() });
