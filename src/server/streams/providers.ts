import { decrypt, hmacHex, signToken } from "../crypto";
import type { StreamKind, StreamSource } from "@/generated/prisma/client";
import { cloudflareSignedUrl, embedHostAllowed, embedParents, isTwitchUrl, muxSignedUrl, twitchEmbedUrl, youtubeEmbedUrl, youtubeProbeUrl } from "./video-providers";

/**
 * Video-provider adapters (VideoStreamingProvider). Each turns a stored (encrypted) licensed source
 * into something the player may use. Credentials never leave the server:
 *  - HLS_PUBLIC:        the URL itself is not secret (e.g. a public licensed feed).
 *  - HLS_SIGNED:        a short-lived HMAC token is appended (generic CDN token authentication).
 *  - HLS_PROXY:         the browser talks only to /api/stream/<token>/…; the upstream URL stays hidden.
 *  - MUX_SIGNED:        Mux Video signed playback (RS256 JWT).
 *  - CLOUDFLARE_SIGNED: Cloudflare Stream signed URL (RS256 JWT).
 *  - YOUTUBE:           official rights-holder video / live stream in YouTube's embedded player.
 *  - EMBED:             a licensed distributor's own embeddable player on an allow-listed host,
 *                       or an official Twitch channel (Twitch embedded player).
 * Add a new adapter here to integrate another licensed provider's playback API.
 */
export type SigningOptions = { tokenParam?: string; expiresParam?: string; ttlSeconds?: number; keyId?: string };

export type PlaybackContext = { eventId: string; userId?: string | null; now?: number };

export type PlayerType = "hls" | "iframe";

export type ProviderAdapter = {
  kind: StreamKind;
  player: PlayerType;
  /** What a healthy probe response looks like: an HLS playlist, or simply HTTP 2xx. */
  probe: "hls" | "http";
  playbackUrl(source: StreamSource, ctx: PlaybackContext): { url: string; expiresAt: Date | null };
  /** URL used by the server-side health checker. */
  probeUrl(source: StreamSource): string;
};

export const STREAM_KINDS = ["HLS_PUBLIC", "HLS_SIGNED", "HLS_PROXY", "MUX_SIGNED", "CLOUDFLARE_SIGNED", "YOUTUBE", "EMBED"] as const satisfies readonly StreamKind[];

export const PROXY_TTL_SECONDS = 4 * 60 * 60;

export function upstreamUrl(source: Pick<StreamSource, "encryptedUrl">): string {
  return decrypt(source.encryptedUrl);
}

/** Generic CDN token auth: token = HMAC_SHA256(secret, path + expires). */
export function signUrl(url: string, secret: string, options: SigningOptions = {}, now = Date.now()) {
  const ttl = options.ttlSeconds ?? 300;
  const expires = Math.floor(now / 1000) + ttl;
  const u = new URL(url);
  const token = hmacHex(secret, `${u.pathname}${expires}`);
  u.searchParams.set(options.expiresParam ?? "expires", String(expires));
  u.searchParams.set(options.tokenParam ?? "token", token);
  return { url: u.toString(), expiresAt: new Date(expires * 1000) };
}

const hlsPublic: ProviderAdapter = {
  kind: "HLS_PUBLIC",
  player: "hls",
  probe: "hls",
  playbackUrl: (s) => ({ url: upstreamUrl(s), expiresAt: null }),
  probeUrl: (s) => upstreamUrl(s),
};

const hlsSigned: ProviderAdapter = {
  kind: "HLS_SIGNED",
  player: "hls",
  probe: "hls",
  playbackUrl: (s, ctx) => {
    if (!s.encryptedSecret) throw new Error("Signed source has no signing secret");
    return signUrl(upstreamUrl(s), decrypt(s.encryptedSecret), (s.signingOptions ?? {}) as SigningOptions, ctx.now);
  },
  probeUrl: (s) => (s.encryptedSecret ? signUrl(upstreamUrl(s), decrypt(s.encryptedSecret), (s.signingOptions ?? {}) as SigningOptions).url : upstreamUrl(s)),
};

const hlsProxy: ProviderAdapter = {
  kind: "HLS_PROXY",
  player: "hls",
  probe: "hls",
  playbackUrl: (s, ctx) => {
    const exp = Math.floor((ctx.now ?? Date.now()) / 1000) + PROXY_TTL_SECONDS;
    const token = signToken({ s: s.id, e: ctx.eventId, u: ctx.userId ?? null, exp });
    return { url: `/api/stream/${token}/index.m3u8`, expiresAt: new Date(exp * 1000) };
  },
  probeUrl: (s) => upstreamUrl(s),
};

function jwtSigner(sign: typeof muxSignedUrl) {
  return (s: StreamSource, now?: number) => {
    const opts = (s.signingOptions ?? {}) as SigningOptions;
    if (!s.encryptedSecret || !opts.keyId) throw new Error("Signed source needs a signing key and key id");
    return sign(upstreamUrl(s), opts.keyId, decrypt(s.encryptedSecret), opts.ttlSeconds ?? 6 * 60 * 60, now);
  };
}

const muxSigned: ProviderAdapter = {
  kind: "MUX_SIGNED",
  player: "hls",
  probe: "hls",
  playbackUrl: (s, ctx) => jwtSigner(muxSignedUrl)(s, ctx.now),
  probeUrl: (s) => jwtSigner(muxSignedUrl)(s).url,
};

const cloudflareSigned: ProviderAdapter = {
  kind: "CLOUDFLARE_SIGNED",
  player: "hls",
  probe: "hls",
  playbackUrl: (s, ctx) => jwtSigner(cloudflareSignedUrl)(s, ctx.now),
  probeUrl: (s) => jwtSigner(cloudflareSignedUrl)(s).url,
};

const youtube: ProviderAdapter = {
  kind: "YOUTUBE",
  player: "iframe",
  probe: "http",
  playbackUrl: (s) => ({ url: youtubeEmbedUrl(upstreamUrl(s)), expiresAt: null }),
  probeUrl: (s) => youtubeProbeUrl(upstreamUrl(s)),
};

const embed: ProviderAdapter = {
  kind: "EMBED",
  player: "iframe",
  probe: "http",
  playbackUrl: (s) => {
    const url = upstreamUrl(s);
    // official Twitch channels use Twitch's documented embed (parent = embedding domains)
    if (isTwitchUrl(url)) return { url: twitchEmbedUrl(url, embedParents()), expiresAt: null };
    if (!embedHostAllowed(url)) throw new Error("Embed host is not in EMBED_ALLOWED_HOSTS");
    return { url, expiresAt: null };
  },
  probeUrl: (s) => upstreamUrl(s),
};

const adapters: Record<StreamKind, ProviderAdapter> = {
  HLS_PUBLIC: hlsPublic,
  HLS_SIGNED: hlsSigned,
  HLS_PROXY: hlsProxy,
  MUX_SIGNED: muxSigned,
  CLOUDFLARE_SIGNED: cloudflareSigned,
  YOUTUBE: youtube,
  EMBED: embed,
};

export function adapterFor(kind: StreamKind): ProviderAdapter {
  return adapters[kind];
}

/** Masked, display-only representation of an upstream URL. */
export function maskUrl(url: string): string {
  try {
    const u = new URL(url);
    const path = u.pathname.length > 12 ? `${u.pathname.slice(0, 6)}…${u.pathname.slice(-6)}` : u.pathname;
    return `${u.protocol}//${u.host}${path}`;
  } catch {
    return "invalid-url";
  }
}
