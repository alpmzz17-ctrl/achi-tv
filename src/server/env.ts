import { createHash } from "node:crypto";
import { z } from "zod";

const bool = z
  .string()
  .optional()
  .transform((v) => v === "true" || v === "1");

const optionalString = z
  .string()
  .optional()
  .transform((v) => (v && v.trim() !== "" ? v.trim() : undefined));

const schema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  APP_URL: z.string().url().default("http://localhost:3000"),
  DATABASE_URL: z.string().min(1, "DATABASE_URL is required"),
  REDIS_URL: optionalString,
  ENCRYPTION_KEY: optionalString,
  PLAYBACK_SIGNING_SECRET: optionalString,
  TRUST_PROXY: bool,
  GEO_COUNTRY_HEADER: optionalString,
  DEFAULT_LOCALE: z.enum(["uz", "tr", "en", "ru"]).default("uz"),
  DEFAULT_TIMEZONE: z.string().default("Asia/Tashkent"),
  LOG_LEVEL: z.string().default("info"),
  TELEGRAM_BOT_TOKEN: optionalString,
  TELEGRAM_BOT_USERNAME: optionalString,
  TELEGRAM_BOT_MODE: z.enum(["polling", "webhook"]).default("polling"),
  TELEGRAM_WEBHOOK_SECRET: optionalString,
  TELEGRAM_MINI_APP_URL: optionalString,
  STORAGE_DRIVER: z.enum(["local", "s3"]).default("local"),
  UPLOAD_DIR: z.string().default("./uploads"),
  S3_ENDPOINT: optionalString,
  S3_REGION: z.string().default("auto"),
  S3_BUCKET: optionalString,
  S3_ACCESS_KEY_ID: optionalString,
  S3_SECRET_ACCESS_KEY: optionalString,
  S3_PUBLIC_URL: optionalString,
  S3_FORCE_PATH_STYLE: bool,
  // Sports-data providers (server-side only; never exposed to the browser)
  THESPORTSDB_API_KEY: optionalString,
  FOOTBALL_DATA_API_KEY: optionalString,
  API_SPORTS_KEY: optionalString,
  DATA_SYNC_ENABLED: z
    .string()
    .optional()
    .transform((v) => v !== "false" && v !== "0"),
  // Video verification (server-side only): YouTube Data API v3 key — live-state checks and
  // official-channel broadcast discovery. Free quota; without it YouTube sources are only checked
  // for embeddability.
  YOUTUBE_API_KEY: optionalString,
  // Hosts of licensed providers' embeddable players (EMBED sources), comma separated
  EMBED_ALLOWED_HOSTS: z
    .string()
    .optional()
    .transform((v) => (v ?? "").split(",").map((h) => h.trim().toLowerCase()).filter(Boolean)),
  WORKER_INTERVAL_SECONDS: z.coerce.number().int().min(5).default(30),
  STREAM_HEALTH_INTERVAL_SECONDS: z.coerce.number().int().min(30).default(120),
});

export type Env = z.infer<typeof schema>;

let cached: Env | null = null;

/** Lazily parsed so `next build` can import server modules without runtime secrets. */
export function env(): Env {
  if (cached) return cached;
  // Railway exposes the generated public host (no scheme); use it when APP_URL is not set explicitly.
  const railwayUrl = process.env.RAILWAY_PUBLIC_DOMAIN ? `https://${process.env.RAILWAY_PUBLIC_DOMAIN}` : undefined;
  const source = { ...process.env, APP_URL: process.env.APP_URL || railwayUrl };
  const parsed = schema.safeParse(source);
  if (!parsed.success) {
    const issues = parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ");
    throw new Error(`Invalid environment configuration: ${issues}`);
  }
  const e = parsed.data;
  if (e.NODE_ENV === "production") {
    const missing = (["ENCRYPTION_KEY", "PLAYBACK_SIGNING_SECRET"] as const).filter((k) => !e[k]);
    if (missing.length) throw new Error(`Missing required production secrets: ${missing.join(", ")}`);
  }
  cached = e;
  return e;
}

/** For tests only. */
export function resetEnvCache() {
  cached = null;
}

export function isTelegramConfigured() {
  return Boolean(env().TELEGRAM_BOT_TOKEN);
}

/**
 * Telegram only accepts [A-Za-z0-9_-]{1,256} as a webhook secret_token. Generated secrets (e.g. base64
 * from a hosting dashboard) are mapped to a SHA-256 hex digest so any secret value works.
 */
export function telegramSecretToken(): string | undefined {
  const s = env().TELEGRAM_WEBHOOK_SECRET;
  if (!s) return undefined;
  return /^[A-Za-z0-9_-]{1,256}$/.test(s) ? s : createHash("sha256").update(s).digest("hex");
}

export function miniAppUrl() {
  const e = env();
  return e.TELEGRAM_MINI_APP_URL ?? `${e.APP_URL.replace(/\/$/, "")}/tg`;
}
