import { describe, expect, it } from "vitest";
import { isOfficialPlatformUrl, OFFICIAL_PLATFORMS, platformById, resolveWatchLinks } from "@/lib/official-platforms";

const p = (id: string) => platformById(id)!;

describe("official platforms", () => {
  it("has unique ids and https default URLs on the platform's own hosts", () => {
    const ids = OFFICIAL_PLATFORMS.map((x) => x.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const platform of OFFICIAL_PLATFORMS) expect(isOfficialPlatformUrl(platform, platform.defaultUrl), platform.id).toBe(true);
    expect(ids).toEqual(expect.arrayContaining(["ufc-fight-pass-uz", "ufc-fight-pass", "setanta-sports", "zor-tv"]));
  });

  it("accepts only the platform's own hosts over https", () => {
    expect(isOfficialPlatformUrl(p("ufc-fight-pass-uz"), "https://fightpass.uz/event/123")).toBe(true);
    expect(isOfficialPlatformUrl(p("ufc-fight-pass-uz"), "http://fightpass.uz/")).toBe(false);
    expect(isOfficialPlatformUrl(p("ufc-fight-pass-uz"), "https://fightpass.uz.evil.example/")).toBe(false);
    expect(isOfficialPlatformUrl(p("ufc-fight-pass-uz"), "https://user:pw@fightpass.uz/")).toBe(false);
    expect(isOfficialPlatformUrl(p("setanta-sports"), "https://app.setantasports.com/live")).toBe(true);
    expect(isOfficialPlatformUrl(p("setanta-sports"), "http://85.117.61.84/setanta3/index.m3u8")).toBe(false);
    expect(isOfficialPlatformUrl(p("ufc-fight-pass"), "not a url")).toBe(false);
  });

  it("allows a shared host only under the broadcaster's own prefix", () => {
    const zor = p("zor-tv");
    expect(isOfficialPlatformUrl(zor, "https://www.youtube.com/channel/UCisKdSbTsPt16yGuN4iNgrA/live")).toBe(true);
    expect(isOfficialPlatformUrl(zor, "https://www.youtube.com/@ZORTVUZ/streams")).toBe(true);
    expect(isOfficialPlatformUrl(zor, "https://www.youtube.com/@ZORTVUZfake")).toBe(false);
    expect(isOfficialPlatformUrl(zor, "https://www.youtube.com/watch?v=abc")).toBe(false);
  });

  it("uses explicit links, else the sport's default platforms, and drops anything unofficial", () => {
    expect(resolveWatchLinks("ufc", []).map((l) => l.platform)).toEqual(["ufc-fight-pass-uz", "ufc-fight-pass"]);
    expect(resolveWatchLinks("football", [])).toEqual([]);
    const explicit = resolveWatchLinks("football", [
      { platform: "setanta-sports", url: "https://app.setantasports.com/" },
      { platform: "setanta-sports", url: "https://app.setantasports.com/other" },
      { platform: "zor-tv", url: "https://pirate.example/zor.m3u8" },
      { platform: "unknown", url: "https://example.com/" },
    ]);
    expect(explicit).toEqual([{ platform: "setanta-sports", url: "https://app.setantasports.com/", name: "Setanta Sports", access: "SUBSCRIPTION", territories: expect.any(Array) }]);
    // an explicit link replaces the UFC defaults
    expect(resolveWatchLinks("ufc", [{ platform: "ufc-fight-pass-uz", url: "https://fightpass.uz/live" }]).map((l) => l.url)).toEqual(["https://fightpass.uz/live"]);
  });
});
