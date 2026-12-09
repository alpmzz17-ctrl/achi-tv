import { createHash, createHmac } from "node:crypto";
import { safeEqual } from "../crypto";

export type TelegramUser = {
  id: number;
  first_name?: string;
  last_name?: string;
  username?: string;
  language_code?: string;
  photo_url?: string;
  is_premium?: boolean;
};

export type ValidationResult = { ok: true; user: TelegramUser; authDate: Date; startParam?: string } | { ok: false; reason: string };

const MAX_AGE_SECONDS = 24 * 60 * 60;

/**
 * Validates Telegram Mini App initData exactly as documented by Telegram:
 *   secret_key = HMAC_SHA256(key="WebAppData", msg=bot_token)
 *   hash       = hex(HMAC_SHA256(key=secret_key, msg=data_check_string))
 * data_check_string = all fields except `hash`, sorted by key, "key=value" joined by "\n".
 */
export function validateInitData(initData: string, botToken: string, maxAgeSeconds = MAX_AGE_SECONDS, now = Date.now()): ValidationResult {
  if (!initData || !botToken) return { ok: false, reason: "missing" };
  const params = new URLSearchParams(initData);
  const hash = params.get("hash");
  if (!hash) return { ok: false, reason: "hash_missing" };
  params.delete("hash");
  const dataCheckString = [...params.entries()]
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([k, v]) => `${k}=${v}`)
    .join("\n");
  const secretKey = createHmac("sha256", "WebAppData").update(botToken).digest();
  const expected = createHmac("sha256", secretKey).update(dataCheckString).digest("hex");
  if (!safeEqual(expected, hash)) return { ok: false, reason: "hash_invalid" };

  const authDate = Number(params.get("auth_date"));
  if (!Number.isFinite(authDate) || authDate <= 0) return { ok: false, reason: "auth_date_invalid" };
  if (now / 1000 - authDate > maxAgeSeconds) return { ok: false, reason: "expired" };

  const userRaw = params.get("user");
  if (!userRaw) return { ok: false, reason: "user_missing" };
  let user: TelegramUser;
  try {
    user = JSON.parse(userRaw) as TelegramUser;
  } catch {
    return { ok: false, reason: "user_invalid" };
  }
  if (!user || typeof user.id !== "number") return { ok: false, reason: "user_invalid" };
  return { ok: true, user, authDate: new Date(authDate * 1000), startParam: params.get("start_param") ?? undefined };
}

/**
 * Validates Telegram Login Widget data:
 *   secret_key = SHA256(bot_token); hash = hex(HMAC_SHA256(secret_key, data_check_string))
 */
export function validateLoginWidget(data: Record<string, string | number | undefined>, botToken: string, maxAgeSeconds = MAX_AGE_SECONDS, now = Date.now()): ValidationResult {
  const { hash, ...rest } = data;
  if (!hash || !botToken) return { ok: false, reason: "hash_missing" };
  const dataCheckString = Object.keys(rest)
    .filter((k) => rest[k] !== undefined && rest[k] !== null && rest[k] !== "")
    .sort()
    .map((k) => `${k}=${rest[k]}`)
    .join("\n");
  const secretKey = createHash("sha256").update(botToken).digest();
  const expected = createHmac("sha256", secretKey).update(dataCheckString).digest("hex");
  if (!safeEqual(expected, String(hash))) return { ok: false, reason: "hash_invalid" };
  const authDate = Number(rest.auth_date);
  if (!Number.isFinite(authDate) || now / 1000 - authDate > maxAgeSeconds) return { ok: false, reason: "expired" };
  const id = Number(rest.id);
  if (!Number.isSafeInteger(id)) return { ok: false, reason: "user_invalid" };
  return {
    ok: true,
    authDate: new Date(authDate * 1000),
    user: {
      id,
      first_name: rest.first_name ? String(rest.first_name) : undefined,
      last_name: rest.last_name ? String(rest.last_name) : undefined,
      username: rest.username ? String(rest.username) : undefined,
      photo_url: rest.photo_url ? String(rest.photo_url) : undefined,
    },
  };
}

/** Test helper / documentation of the signing algorithm. */
export function signInitData(fields: Record<string, string>, botToken: string): string {
  const dcs = Object.keys(fields)
    .sort()
    .map((k) => `${k}=${fields[k]}`)
    .join("\n");
  const secretKey = createHmac("sha256", "WebAppData").update(botToken).digest();
  const hash = createHmac("sha256", secretKey).update(dcs).digest("hex");
  return new URLSearchParams({ ...fields, hash }).toString();
}

export function signLoginWidget(fields: Record<string, string | number>, botToken: string) {
  const dcs = Object.keys(fields)
    .sort()
    .map((k) => `${k}=${fields[k]}`)
    .join("\n");
  const secretKey = createHash("sha256").update(botToken).digest();
  return { ...fields, hash: createHmac("sha256", secretKey).update(dcs).digest("hex") };
}
