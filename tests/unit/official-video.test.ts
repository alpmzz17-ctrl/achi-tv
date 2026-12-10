import { beforeEach, describe, expect, it, vi } from "vitest";
import { channelBroadcasts, clearYoutubeCache, fetchYoutubeLiveStates, youtubeHealth, youtubeLiveStateCached, youtubeVideoId, type YoutubeLiveState } from "@/server/streams/youtube";
import { twitchEmbedUrl } from "@/server/streams/video-providers";
import { OFFICIAL_CHANNELS, parseBroadcastTitle } from "@/server/streams/official-channels";

const CH = "UCtInrnU3QbWqFGsdKT1GZtg";

function video(id: string, over: Record<string, unknown> = {}) {
  return {
    id,
    snippet: { title: "LIVE - A v B | Cup", channelId: CH, channelTitle: "FIBA", liveBroadcastContent: "live" },
    status: { embeddable: true, privacyStatus: "public" },
    liveStreamingDetails: { actualStartTime: "2026-12-10T23:00:00Z" },
    ...over,
  };
}

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

const state = (over: Partial<YoutubeLiveState> = {}): YoutubeLiveState => ({
  id: "VC3F7eYV9v0",
  title: "t",
  channelId: CH,
  channelTitle: "FIBA",
  live: "live",
  embeddable: true,
  publicVideo: true,
  scheduledStart: null,
  actualStart: null,
  actualEnd: null,
  ...over,
});

describe("YouTube live verification", () => {
  beforeEach(() => clearYoutubeCache());

  it("extracts the video id of watch / live / youtu.be URLs and none for channels", () => {
    expect(youtubeVideoId("https://www.youtube.com/watch?v=VC3F7eYV9v0")).toBe("VC3F7eYV9v0");
    expect(youtubeVideoId("https://www.youtube.com/live/VC3F7eYV9v0")).toBe("VC3F7eYV9v0");
    expect(youtubeVideoId(`https://www.youtube.com/channel/${CH}/live`)).toBeNull();
  });

  it("reports ONLINE only for a live, public, embeddable broadcast", () => {
    expect(youtubeHealth(state()).status).toBe("ONLINE");
    expect(youtubeHealth(state({ live: "upcoming", scheduledStart: new Date("2030-01-01T00:00:00Z") }), new Date("2026-12-10T00:00:00Z"))).toEqual({ status: "OFFLINE", error: "Not live yet — scheduled 2030-01-01T00:00:00.000Z" });
    expect(youtubeHealth(state({ live: "none", actualEnd: new Date() })).error).toBe("Broadcast has ended");
    expect(youtubeHealth(state({ embeddable: false })).status).toBe("OFFLINE");
    expect(youtubeHealth(state({ publicVideo: false })).status).toBe("OFFLINE");
    expect(youtubeHealth(undefined).status).toBe("OFFLINE");
  });

  it("never puts the API key into error messages", async () => {
    const fetchImpl = vi.fn(async () => json({ error: { message: "API key not valid" } }, 400));
    await expect(fetchYoutubeLiveStates(["VC3F7eYV9v0"], "SECRET-KEY", fetchImpl as unknown as typeof fetch)).rejects.toThrow(/^YouTube Data API: HTTP 400 — API key not valid$/);
    await expect(fetchYoutubeLiveStates(["VC3F7eYV9v0"], "SECRET-KEY", fetchImpl as unknown as typeof fetch)).rejects.not.toThrow(/SECRET/);
  });

  it("keeps only live/upcoming public embeddable broadcasts of the channel itself", async () => {
    const fetchImpl = vi.fn(async (url: string) => {
      if (url.includes("/playlistItems")) {
        expect(url).toContain(`playlistId=UU${CH.slice(2)}`);
        return json({ items: ["aaaaaaaaaaa", "bbbbbbbbbbb", "ccccccccccc", "ddddddddddd"].map((videoId) => ({ contentDetails: { videoId } })) });
      }
      return json({
        items: [
          video("aaaaaaaaaaa"),
          video("bbbbbbbbbbb", { snippet: { title: "old", channelId: CH, liveBroadcastContent: "none" } }),
          video("ccccccccccc", { status: { embeddable: false, privacyStatus: "public" } }),
          video("ddddddddddd", { snippet: { title: "re-upload", channelId: "UCxxxxxxxxxxxxxxxxxxxxxx", liveBroadcastContent: "live" } }),
        ],
      });
    });
    const res = await channelBroadcasts(CH, "k", fetchImpl as unknown as typeof fetch);
    expect(res.map((b) => b.id)).toEqual(["aaaaaaaaaaa"]);
  });

  it("checks many sources with one cached API call", async () => {
    const fetchImpl = vi.fn(async () => json({ items: [video("aaaaaaaaaaa"), video("bbbbbbbbbbb")] }));
    await youtubeLiveStateCached(["aaaaaaaaaaa", "bbbbbbbbbbb"], "k", fetchImpl as unknown as typeof fetch);
    const again = await youtubeLiveStateCached(["aaaaaaaaaaa"], "k", fetchImpl as unknown as typeof fetch);
    expect(fetchImpl).toHaveBeenCalledTimes(1);
    expect(again.get("aaaaaaaaaaa")?.live).toBe("live");
  });
});

describe("Twitch embeds", () => {
  it("builds the official embedded player with every parent domain", () => {
    const url = new URL(twitchEmbedUrl("https://www.twitch.tv/EASPORTSFC", ["achi.example", "web.telegram.org"]));
    expect(url.origin).toBe("https://player.twitch.tv");
    expect(url.searchParams.get("channel")).toBe("easportsfc");
    expect(url.searchParams.getAll("parent")).toEqual(["achi.example", "web.telegram.org"]);
    expect(new URL(twitchEmbedUrl("https://www.twitch.tv/videos/123456", ["a.example"])).searchParams.get("video")).toBe("123456");
  });

  it("rejects other hosts and invalid channels", () => {
    expect(() => twitchEmbedUrl("https://evil.example/x", ["a.example"])).toThrow();
    expect(() => twitchEmbedUrl("https://www.twitch.tv/", ["a.example"])).toThrow();
  });
});

describe("official broadcast titles", () => {
  it("splits teams and round and drops the LIVE prefix", () => {
    expect(parseBroadcastTitle("LIVE - Costa Rica v Honduras | FIBA U16 Women's AmeriCup 2027 Qualifiers")).toEqual({
      title: "Costa Rica vs Honduras",
      home: "Costa Rica",
      away: "Honduras",
      round: "FIBA U16 Women's AmeriCup 2027 Qualifiers",
    });
    expect(parseBroadcastTitle("ONE Fight Night 40: Full Event").home).toBeNull();
  });

  it("lists only well-formed channel ids", () => {
    for (const c of OFFICIAL_CHANNELS) expect(c.channelId).toMatch(/^UC[A-Za-z0-9_-]{22}$/);
  });
});
