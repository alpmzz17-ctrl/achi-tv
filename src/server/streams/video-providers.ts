import { createPrivateKey, createSign } from "node:crypto";
import { env } from "../env";

/**
 * Helpers for the licensed video-provider adapters that are not plain HLS URLs:
 *   - Mux Video signed playback          https://docs.mux.com/guides/secure-video-playback
 *   - Cloudflare Stream signed URLs      https://developers.cloudflare.com/stream/viewing-videos/securing-your-stream/
 *   - YouTube embedded player (official rights-holder channels only)
 *   - Allow-listed embeddable players of licensed distributors (EMBED_ALLOWED_HOSTS)
 * These are delivery/playback integrations: ACHİ TV still needs the distribution rights for the content.
 */

const b64url = (input: Buffer | string) => Buffer.from(input).toString("base64url");

/** Accepts a PEM private key or the base64-encoded PEM that Mux and Cloudflare hand out. */
export function loadPrivateKey(secret: string) {
  const trimmed = secret.trim();
  const pem = trimmed.includes("-----BEGIN") ? trimmed : Buffer.from(trimmed, "base64").toString("utf8");
  if (!pem.includes("-----BEGIN")) throw new Error("Signing key must be a PEM private key (or base64-encoded PEM)");
  return createPrivateKey(pem);
}

export function signRs256Jwt(header: Record<string, unknown>, payload: Record<string, unknown>, privateKeyPem: string) {
  const data = `${b64url(JSON.stringify({ alg: "RS256", typ: "JWT", ...header }))}.${b64url(JSON.stringify(payload))}`;
  const signature = createSign("RSA-SHA256").update(data).sign(loadPrivateKey(privateKeyPem));
  return `${data}.${b64url(signature)}`;
}

// ── Mux ────────────────────────────────────────────────────────────────────
/** https://stream.mux.com/{PLAYBACK_ID}.m3u8 → PLAYBACK_ID */
export function muxPlaybackId(url: string) {
  const u = new URL(url);
  if (u.hostname !== "stream.mux.com") throw new Error("Mux URL must be https://stream.mux.com/<playback-id>.m3u8");
  const id = u.pathname.replace(/^\//, "").replace(/\.m3u8$/, "");
  if (!/^[A-Za-z0-9]{10,}$/.test(id)) throw new Error("Invalid Mux playback id");
  return id;
}

export function muxSignedUrl(url: string, keyId: string, privateKey: string, ttlSeconds: number, now = Date.now()) {
  const playbackId = muxPlaybackId(url);
  const exp = Math.floor(now / 1000) + ttlSeconds;
  const token = signRs256Jwt({ kid: keyId }, { sub: playbackId, aud: "v", exp, kid: keyId }, privateKey);
  return { url: `https://stream.mux.com/${playbackId}.m3u8?token=${token}`, expiresAt: new Date(exp * 1000) };
}

// ── Cloudflare Stream ──────────────────────────────────────────────────────
/** https://customer-<code>.cloudflarestream.com/<VIDEO_UID>/manifest/video.m3u8 → { host, uid } */
export function cloudflareVideo(url: string) {
  const u = new URL(url);
  if (!/^customer-[a-z0-9]+\.cloudflarestream\.com$/.test(u.hostname)) throw new Error("Cloudflare Stream URL must be https://customer-<code>.cloudflarestream.com/<video-uid>/manifest/video.m3u8");
  const uid = u.pathname.split("/").filter(Boolean)[0] ?? "";
  if (!/^[a-f0-9]{32}$/.test(uid)) throw new Error("Invalid Cloudflare Stream video uid");
  return { host: u.hostname, uid };
}

export function cloudflareSignedUrl(url: string, keyId: string, privateKey: string, ttlSeconds: number, now = Date.now()) {
  const { host, uid } = cloudflareVideo(url);
  const exp = Math.floor(now / 1000) + ttlSeconds;
  const token = signRs256Jwt({ kid: keyId }, { sub: uid, kid: keyId, exp, nbf: Math.floor(now / 1000) - 30 }, privateKey);
  return { url: `https://${host}/${token}/manifest/video.m3u8`, expiresAt: new Date(exp * 1000) };
}

// ── YouTube ────────────────────────────────────────────────────────────────
/**
 * Converts the URL of an official channel's video / live stream into a privacy-enhanced embed URL.
 * Supported: watch?v=ID, youtu.be/ID, /live/ID, /embed/ID, /channel/UC…(/live) → the channel's current live stream.
 */
export function youtubeEmbedUrl(input: string) {
  const u = new URL(input);
  const host = u.hostname.replace(/^www\.|^m\./, "");
  if (!["youtube.com", "youtu.be", "youtube-nocookie.com"].includes(host)) throw new Error("Not a YouTube URL");
  const params = "autoplay=1&playsinline=1&rel=0&modestbranding=1";
  const videoId = (id: string | undefined | null) => {
    if (!id || !/^[A-Za-z0-9_-]{11}$/.test(id)) throw new Error("Invalid YouTube video id");
    return `https://www.youtube-nocookie.com/embed/${id}?${params}`;
  };
  const parts = u.pathname.split("/").filter(Boolean);
  if (host === "youtu.be") return videoId(parts[0]);
  if (parts[0] === "watch") return videoId(u.searchParams.get("v"));
  if (parts[0] === "live" || parts[0] === "embed" || parts[0] === "shorts") {
    if (parts[1] === "live_stream" && u.searchParams.get("channel")) return channel(u.searchParams.get("channel")!);
    return videoId(parts[1]);
  }
  if (parts[0] === "channel") return channel(parts[1]);
  throw new Error("Unsupported YouTube URL — use a video, live or /channel/UC… URL");

  function channel(id: string | undefined) {
    if (!id || !/^UC[A-Za-z0-9_-]{22}$/.test(id)) throw new Error("Invalid YouTube channel id (expected UC…)");
    return `https://www.youtube-nocookie.com/embed/live_stream?channel=${id}&${params}`;
  }
}

/** oEmbed endpoint: 200 when the video exists and the owner allows embedding. */
export function youtubeProbeUrl(input: string) {
  const embed = new URL(youtubeEmbedUrl(input));
  const channel = embed.searchParams.get("channel");
  const target = channel ? `https://www.youtube.com/channel/${channel}/live` : `https://www.youtube.com/watch?v=${embed.pathname.split("/").pop()}`;
  return `https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(target)}`;
}

// ── Generic licensed embed ─────────────────────────────────────────────────
// ── Twitch ─────────────────────────────────────────────────────────────────
/**
 * Official Twitch channel (e.g. esports organisers) → Twitch embedded player.
 * https://dev.twitch.tv/docs/embed/video-and-clips/ — `parent` must list every domain the player is
 * embedded on (ACHİ TV's own host, plus Telegram Web, which frames the Mini App).
 */
export function isTwitchUrl(url: string) {
  return ["twitch.tv", "www.twitch.tv", "m.twitch.tv", "player.twitch.tv"].includes(new URL(url).hostname.toLowerCase());
}

export function twitchEmbedUrl(input: string, parents: string[]) {
  const u = new URL(input);
  if (!isTwitchUrl(input)) throw new Error("Not a Twitch URL");
  const params = new URLSearchParams();
  const channel = u.hostname === "player.twitch.tv" ? u.searchParams.get("channel") : u.pathname.split("/").filter(Boolean)[0];
  const video = u.hostname === "player.twitch.tv" ? u.searchParams.get("video") : u.pathname.match(/^\/videos\/(\d+)/)?.[1];
  if (video) params.set("video", video.replace(/^v/, ""));
  else if (channel && /^[A-Za-z0-9_]{3,25}$/.test(channel)) params.set("channel", channel.toLowerCase());
  else throw new Error("Twitch URL must be https://www.twitch.tv/<channel> or /videos/<id>");
  for (const p of [...new Set(parents.filter(Boolean))]) params.append("parent", p);
  params.set("autoplay", "true");
  return `https://player.twitch.tv/?${params.toString()}`;
}

/** Domains that embed the Twitch player: ACHİ TV's own host and Telegram Web (Mini App frame). */
export function embedParents() {
  let host = "localhost";
  try {
    host = new URL(env().APP_URL).hostname;
  } catch {}
  return [host, "web.telegram.org"];
}

export function embedHostAllowed(url: string) {
  const host = new URL(url).hostname.toLowerCase();
  return env().EMBED_ALLOWED_HOSTS.some((h) => host === h || (h.startsWith("*.") && host.endsWith(h.slice(1))));
}
