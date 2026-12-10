import { createPublicKey, createVerify, generateKeyPairSync } from "node:crypto";
import { describe, expect, it } from "vitest";
import { cloudflareSignedUrl, cloudflareVideo, loadPrivateKey, muxPlaybackId, muxSignedUrl, youtubeEmbedUrl, youtubeProbeUrl } from "@/server/streams/video-providers";

const { privateKey, publicKey } = generateKeyPairSync("rsa", { modulusLength: 2048, privateKeyEncoding: { type: "pkcs8", format: "pem" }, publicKeyEncoding: { type: "spki", format: "pem" } });
const base64Pem = Buffer.from(privateKey).toString("base64");

function decodeJwt(token: string) {
  const [h, p, s] = token.split(".");
  const ok = createVerify("RSA-SHA256").update(`${h}.${p}`).verify(createPublicKey(publicKey), Buffer.from(s!, "base64url"));
  return { header: JSON.parse(Buffer.from(h!, "base64url").toString()), payload: JSON.parse(Buffer.from(p!, "base64url").toString()), ok };
}

describe("YouTube adapter", () => {
  it("turns official video, live and channel URLs into privacy-enhanced embeds", () => {
    expect(youtubeEmbedUrl("https://www.youtube.com/watch?v=dQw4w9WgXcQ")).toMatch(/^https:\/\/www\.youtube-nocookie\.com\/embed\/dQw4w9WgXcQ\?/);
    expect(youtubeEmbedUrl("https://youtu.be/dQw4w9WgXcQ")).toContain("/embed/dQw4w9WgXcQ");
    expect(youtubeEmbedUrl("https://www.youtube.com/live/dQw4w9WgXcQ?si=x")).toContain("/embed/dQw4w9WgXcQ");
    expect(youtubeEmbedUrl("https://www.youtube.com/channel/UCG5qGWdu8nIRZqJ_GgDwQ-w/live")).toContain("/embed/live_stream?channel=UCG5qGWdu8nIRZqJ_GgDwQ-w");
  });

  it("rejects other hosts and malformed ids", () => {
    expect(() => youtubeEmbedUrl("https://evil.example/watch?v=dQw4w9WgXcQ")).toThrow();
    expect(() => youtubeEmbedUrl("https://www.youtube.com/watch?v=short")).toThrow();
    expect(() => youtubeEmbedUrl("https://www.youtube.com/@somehandle")).toThrow();
  });

  it("probes through oEmbed (detects removed or non-embeddable videos)", () => {
    expect(youtubeProbeUrl("https://youtu.be/dQw4w9WgXcQ")).toBe(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent("https://www.youtube.com/watch?v=dQw4w9WgXcQ")}`);
  });
});

describe("Mux signed playback", () => {
  it("signs an RS256 token for the playback id", () => {
    expect(muxPlaybackId("https://stream.mux.com/AbCdEf0123456789.m3u8")).toBe("AbCdEf0123456789");
    const now = Date.UTC(2026, 11, 12, 12);
    const r = muxSignedUrl("https://stream.mux.com/AbCdEf0123456789.m3u8", "key-1", base64Pem, 3600, now);
    const token = new URL(r.url).searchParams.get("token")!;
    const jwt = decodeJwt(token);
    expect(jwt.ok).toBe(true);
    expect(jwt.header).toMatchObject({ alg: "RS256", kid: "key-1" });
    expect(jwt.payload).toMatchObject({ sub: "AbCdEf0123456789", aud: "v", exp: now / 1000 + 3600 });
    expect(r.expiresAt.getTime()).toBe(now + 3_600_000);
  });

  it("rejects non-Mux URLs", () => {
    expect(() => muxPlaybackId("https://cdn.example.test/x.m3u8")).toThrow();
  });
});

describe("Cloudflare Stream signed URLs", () => {
  const url = "https://customer-abc123.cloudflarestream.com/0123456789abcdef0123456789abcdef/manifest/video.m3u8";
  it("replaces the video uid with a signed token", () => {
    expect(cloudflareVideo(url)).toEqual({ host: "customer-abc123.cloudflarestream.com", uid: "0123456789abcdef0123456789abcdef" });
    const r = cloudflareSignedUrl(url, "kid-9", privateKey, 600, Date.UTC(2026, 11, 12));
    const [, token] = new URL(r.url).pathname.split("/");
    const jwt = decodeJwt(token!);
    expect(jwt.ok).toBe(true);
    expect(jwt.payload).toMatchObject({ sub: "0123456789abcdef0123456789abcdef", kid: "kid-9" });
    expect(r.url).toMatch(/\/manifest\/video\.m3u8$/);
  });

  it("validates keys and hosts", () => {
    expect(() => loadPrivateKey("not-a-key")).toThrow();
    expect(() => cloudflareVideo("https://videodelivery.example/abc/manifest/video.m3u8")).toThrow();
  });
});
