/**
 * Live-state verification for official YouTube broadcasts, using only official interfaces:
 *  - YouTube Data API v3 `videos.list` (1 quota unit per call, up to 50 ids)
 *      https://developers.google.com/youtube/v3/docs/videos/list
 *  - YouTube Data API v3 `playlistItems.list` on the channel's uploads playlist (1 unit)
 *      https://developers.google.com/youtube/v3/docs/playlistItems/list
 * Pages are never scraped. Without YOUTUBE_API_KEY only embeddability can be checked (oEmbed),
 * so a YouTube source is never reported as "live" unless the Data API confirms it.
 */
import { youtubeEmbedUrl } from "./video-providers";

export type YoutubeLiveState = {
  id: string;
  title: string;
  channelId: string;
  channelTitle: string;
  /** "live" = broadcasting now, "upcoming" = scheduled, "none" = ended or a normal video */
  live: "live" | "upcoming" | "none";
  embeddable: boolean;
  publicVideo: boolean;
  scheduledStart: Date | null;
  actualStart: Date | null;
  actualEnd: Date | null;
};

const API = "https://www.googleapis.com/youtube/v3";

/** Video id of a YouTube watch / live / embed / youtu.be URL, or null for channel URLs. */
export function youtubeVideoId(url: string): string | null {
  const embed = new URL(youtubeEmbedUrl(url));
  if (embed.searchParams.get("channel")) return null;
  return embed.pathname.split("/").pop() ?? null;
}

/** Channel id of a /channel/UC… or embed/live_stream?channel=UC… URL, otherwise null. */
export function youtubeChannelId(url: string): string | null {
  return new URL(youtubeEmbedUrl(url)).searchParams.get("channel");
}

type VideosResponse = {
  items?: {
    id: string;
    snippet?: { title?: string; channelId?: string; channelTitle?: string; liveBroadcastContent?: string };
    status?: { embeddable?: boolean; privacyStatus?: string };
    liveStreamingDetails?: { scheduledStartTime?: string; actualStartTime?: string; actualEndTime?: string };
  }[];
  error?: { message?: string };
};

const date = (v?: string) => (v ? new Date(v) : null);

export async function fetchYoutubeLiveStates(ids: string[], apiKey: string, fetchImpl: typeof fetch = fetch): Promise<YoutubeLiveState[]> {
  const unique = [...new Set(ids.filter((id) => /^[A-Za-z0-9_-]{11}$/.test(id)))].slice(0, 50);
  if (!unique.length) return [];
  const url = `${API}/videos?part=snippet,status,liveStreamingDetails&id=${unique.join(",")}&key=${encodeURIComponent(apiKey)}`;
  const res = await fetchImpl(url, { signal: AbortSignal.timeout(10_000) });
  const body = (await res.json().catch(() => ({}))) as VideosResponse;
  // never echo the request URL: it contains the API key
  if (!res.ok) throw new Error(`YouTube Data API: HTTP ${res.status}${body.error?.message ? ` — ${body.error.message.slice(0, 120)}` : ""}`);
  return (body.items ?? []).map((v) => {
    const d = v.liveStreamingDetails;
    const content = v.snippet?.liveBroadcastContent;
    return {
      id: v.id,
      title: v.snippet?.title ?? "",
      channelId: v.snippet?.channelId ?? "",
      channelTitle: v.snippet?.channelTitle ?? "",
      live: content === "live" ? "live" : content === "upcoming" ? "upcoming" : "none",
      embeddable: v.status?.embeddable !== false,
      publicVideo: v.status?.privacyStatus === "public",
      scheduledStart: date(d?.scheduledStartTime),
      actualStart: date(d?.actualStartTime),
      actualEnd: date(d?.actualEndTime),
    };
  });
}

/**
 * Latest video ids of a channel's uploads playlist ("UU" + channel id without "UC"), which also lists
 * scheduled and running public live streams. `playlistItems.list` costs 1 quota unit.
 * (The public Atom feed does not list scheduled broadcasts, so it is not used.)
 */
export async function channelUploadIds(channelId: string, apiKey: string, fetchImpl: typeof fetch = fetch): Promise<string[]> {
  if (!/^UC[A-Za-z0-9_-]{22}$/.test(channelId)) throw new Error("Invalid YouTube channel id");
  const playlist = `UU${channelId.slice(2)}`;
  const res = await fetchImpl(`${API}/playlistItems?part=contentDetails&maxResults=25&playlistId=${playlist}&key=${encodeURIComponent(apiKey)}`, { signal: AbortSignal.timeout(10_000) });
  const body = (await res.json().catch(() => ({}))) as { items?: { contentDetails?: { videoId?: string } }[]; error?: { message?: string } };
  if (!res.ok) throw new Error(`YouTube Data API: HTTP ${res.status}${body.error?.message ? ` — ${body.error.message.slice(0, 120)}` : ""}`);
  return (body.items ?? []).map((i) => i.contentDetails?.videoId).filter((id): id is string => Boolean(id));
}

/** Live and upcoming public, embeddable broadcasts of one official channel (2 quota units). */
export async function channelBroadcasts(channelId: string, apiKey: string, fetchImpl: typeof fetch = fetch) {
  const ids = await channelUploadIds(channelId, apiKey, fetchImpl);
  const states = await fetchYoutubeLiveStates(ids, apiKey, fetchImpl);
  return states.filter((s) => s.live !== "none" && s.embeddable && s.publicVideo && s.channelId === channelId);
}

// Short cache so one health-check round costs one videos.list call for all YouTube sources.
const cache = new Map<string, { at: number; state: YoutubeLiveState | undefined }>();
const CACHE_MS = 90_000;

export async function youtubeLiveStateCached(ids: string[], apiKey: string, fetchImpl: typeof fetch = fetch) {
  const now = Date.now();
  const missing = ids.filter((id) => (cache.get(id)?.at ?? 0) < now - CACHE_MS);
  for (let i = 0; i < missing.length; i += 50) {
    const batch = missing.slice(i, i + 50);
    const states = await fetchYoutubeLiveStates(batch, apiKey, fetchImpl);
    for (const id of batch) cache.set(id, { at: now, state: states.find((s) => s.id === id) });
  }
  return new Map(ids.map((id) => [id, cache.get(id)?.state]));
}

export function clearYoutubeCache() {
  cache.clear();
}

/** Health verdict for one YouTube source from its Data API state. */
export function youtubeHealth(state: YoutubeLiveState | undefined, now = new Date()): { status: "ONLINE" | "OFFLINE"; error: string | null } {
  if (!state) return { status: "OFFLINE", error: "Video not found, private or removed" };
  if (!state.embeddable) return { status: "OFFLINE", error: "Embedding disabled by the channel" };
  if (!state.publicVideo) return { status: "OFFLINE", error: "Video is not public" };
  if (state.live === "live") return { status: "ONLINE", error: null };
  if (state.live === "upcoming") {
    const at = state.scheduledStart && state.scheduledStart > now ? ` — scheduled ${state.scheduledStart.toISOString()}` : "";
    return { status: "OFFLINE", error: `Not live yet${at}` };
  }
  // ended live broadcast or a normal (VOD) video: playable, but not a live broadcast
  return state.actualEnd ? { status: "OFFLINE", error: "Broadcast has ended" } : { status: "ONLINE", error: null };
}
