import { describe, expect, it } from "vitest";
import { channelStatus, formatLabel, PUBLIC_RIGHTS, publicChannelWhere } from "@/server/services/channels";
import { liveChannelInput } from "@/server/validation";
import { FOLLOWED_OFFICIAL_CHANNELS, OFFICIAL_LIVE_CHANNELS } from "../../prisma/seed-channels";

const base = {
  slug: "bellator-mma-247",
  name: "Bellator MMA 24/7",
  sportId: "sport1",
  country: "US",
  language: "en",
  officialUrl: "https://www.youtube.com/@BellatorMMA",
  rights: "OFFICIAL_EMBED",
  isPublished: true,
  sortOrder: 0,
};

describe("channel status", () => {
  it("is LIVE only after a successful check", () => {
    expect(channelStatus("ONLINE")).toBe("LIVE");
    expect(channelStatus("DEGRADED")).toBe("LIVE");
    expect(channelStatus("OFFLINE")).toBe("OFFLINE");
    expect(channelStatus("UNKNOWN")).toBe("UNVERIFIED");
    expect(channelStatus(null)).toBe("UNVERIFIED");
  });

  it("labels the delivery format", () => {
    expect(formatLabel("YOUTUBE")).toBe("YouTube");
    expect(formatLabel("EMBED", "https://www.twitch.tv/fiba")).toBe("Twitch");
    expect(formatLabel("HLS_PUBLIC")).toBe("HLS");
  });
});

describe("public visibility", () => {
  it("never exposes pending or rejected channels", () => {
    expect(PUBLIC_RIGHTS).toEqual(["OFFICIAL_EMBED", "LICENSED"]);
    const where = publicChannelWhere(new Date("2026-12-11T00:00:00Z"));
    expect(where.isPublished).toBe(true);
    expect(where.rights).toEqual({ in: ["OFFICIAL_EMBED", "LICENSED"] });
  });

  it("requires an enabled source with a valid license", () => {
    const where = publicChannelWhere(new Date("2026-12-11T00:00:00Z"));
    expect(where.source).toMatchObject({ isEnabled: true, licenses: { some: expect.any(Object) } });
  });
});

describe("channel input validation", () => {
  it("accepts a well-formed channel", () => {
    expect(liveChannelInput.safeParse({ ...base, youtubeChannelId: "UCnkMTsKYqhHm6l6GQzg4szg", logoUrl: "" }).success).toBe(true);
  });

  it("rejects bad slugs, countries, channel ids and rights", () => {
    expect(liveChannelInput.safeParse({ ...base, slug: "Bad Slug!" }).success).toBe(false);
    expect(liveChannelInput.safeParse({ ...base, country: "USA1" }).success).toBe(false);
    expect(liveChannelInput.safeParse({ ...base, youtubeChannelId: "not-a-channel" }).success).toBe(false);
    expect(liveChannelInput.safeParse({ ...base, rights: "PIRATE" }).success).toBe(false);
    expect(liveChannelInput.safeParse({ ...base, officialUrl: "javascript:alert(1)" }).success).toBe(false);
  });
});

describe("seeded official channels", () => {
  it("are rights-holder YouTube channels with consistent ids", () => {
    expect(OFFICIAL_LIVE_CHANNELS.length).toBeGreaterThanOrEqual(10);
    const slugs = new Set(OFFICIAL_LIVE_CHANNELS.map((c) => c.slug));
    expect(slugs.size).toBe(OFFICIAL_LIVE_CHANNELS.length);
    for (const c of OFFICIAL_LIVE_CHANNELS) {
      expect(c.channelId).toMatch(/^UC[\w-]{22}$/);
      expect(c.videoId).toMatch(/^[\w-]{11}$/);
      expect(c.slug).toMatch(/^[a-z0-9-]+$/);
      expect(c.logo).toMatch(/^https:\/\//);
    }
  });

  it("followed official channels have unique slugs, canonical channel ids and no fixed video", () => {
    const all = [...OFFICIAL_LIVE_CHANNELS, ...FOLLOWED_OFFICIAL_CHANNELS].map((c) => c.slug);
    expect(new Set(all).size).toBe(all.length);
    for (const c of FOLLOWED_OFFICIAL_CHANNELS) {
      expect(c.channelId).toMatch(/^UC[\w-]{22}$/);
      expect("videoId" in c).toBe(false);
      expect(c.country).toMatch(/^[A-Z]{2}$/);
    }
    expect(FOLLOWED_OFFICIAL_CHANNELS.map((c) => c.slug)).toEqual(expect.arrayContaining(["zor-tv", "setanta-sports-uzbekistan", "setanta-sports-georgia"]));
  });
});
