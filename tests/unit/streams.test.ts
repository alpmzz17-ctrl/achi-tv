import { describe, expect, it } from "vitest";
import { decodeTarget, isPlaylist, rewritePlaylist } from "@/server/streams/proxy";
import { maskUrl, signUrl } from "@/server/streams/providers";
import { territoryAllowed } from "@/server/streams/playback";
import { hmacHex } from "@/server/crypto";

const PLAYLIST = `#EXTM3U
#EXT-X-VERSION:6
#EXT-X-KEY:METHOD=AES-128,URI="keys/k1.key"
#EXT-X-MAP:URI="init.mp4"
#EXTINF:6.0,
seg-001.ts?token=abc

#EXTINF:6.0,
https://cdn.example.test/live/seg-002.ts
#EXT-X-STREAM-INF:BANDWIDTH=800000
../low/index.m3u8`;

describe("HLS proxy playlist rewriting", () => {
  const out = rewritePlaylist(PLAYLIST, "https://cdn.example.test/live/hd/index.m3u8", "/api/stream/TOKEN");
  const lines = out.split("\n");
  const targets = [...out.matchAll(/\/api\/stream\/TOKEN\/r\?u=([A-Za-z0-9_-]+)/g)].map((m) => decodeTarget(m[1]!));

  it("routes every URI through the proxy and resolves relative references", () => {
    expect(targets).toEqual([
      "https://cdn.example.test/live/hd/keys/k1.key",
      "https://cdn.example.test/live/hd/init.mp4",
      "https://cdn.example.test/live/hd/seg-001.ts?token=abc",
      "https://cdn.example.test/live/seg-002.ts",
      "https://cdn.example.test/live/low/index.m3u8",
    ]);
  });

  it("never leaks upstream URLs or tokens in the rewritten playlist", () => {
    expect(out).not.toContain("cdn.example.test");
    expect(out).not.toContain("token=abc");
  });

  it("keeps tags, comments and blank lines intact", () => {
    expect(lines[0]).toBe("#EXTM3U");
    expect(lines[1]).toBe("#EXT-X-VERSION:6");
    expect(lines).toContain("");
    expect(lines.filter((l) => l.startsWith("#EXTINF"))).toHaveLength(2);
  });

  it("detects playlists by content type or extension", () => {
    expect(isPlaylist("application/vnd.apple.mpegurl", "/x")).toBe(true);
    expect(isPlaylist(null, "https://a/b/index.m3u8?x=1")).toBe(true);
    expect(isPlaylist("video/mp2t", "https://a/seg.ts")).toBe(false);
  });
});

describe("signed URLs", () => {
  it("appends an HMAC token bound to path and expiry", () => {
    const now = Date.UTC(2026, 11, 9, 12);
    const { url, expiresAt } = signUrl("https://cdn.example.test/live/master.m3u8", "s3cret-signing", { ttlSeconds: 600 }, now);
    const u = new URL(url);
    const expires = Number(u.searchParams.get("expires"));
    expect(expires).toBe(now / 1000 + 600);
    expect(u.searchParams.get("token")).toBe(hmacHex("s3cret-signing", `/live/master.m3u8${expires}`));
    expect(expiresAt.getTime()).toBe(expires * 1000);
  });

  it("supports provider-specific parameter names", () => {
    const { url } = signUrl("https://cdn.example.test/a.m3u8", "k", { tokenParam: "st", expiresParam: "e" });
    expect(new URL(url).searchParams.has("st")).toBe(true);
    expect(new URL(url).searchParams.has("e")).toBe(true);
  });

  it("masks URLs for display without query strings or full paths", () => {
    expect(maskUrl("https://cdn.example.test/live/very-long-secret-path/master.m3u8?token=abc")).toBe("https://cdn.example.test/live/…r.m3u8");
    expect(maskUrl("not a url")).toBe("invalid-url");
  });
});

describe("territory checks", () => {
  it("allows WORLD and empty lists everywhere", () => {
    expect(territoryAllowed(["WORLD"], "UZ")).toBe(true);
    expect(territoryAllowed([], "TR")).toBe(true);
  });
  it("restricts to listed countries when the viewer country is known", () => {
    expect(territoryAllowed(["UZ", "KZ"], "uz")).toBe(true);
    expect(territoryAllowed(["UZ", "KZ"], "TR")).toBe(false);
  });
  it("allows when geo information is unavailable", () => {
    expect(territoryAllowed(["UZ"], null)).toBe(true);
  });
});
