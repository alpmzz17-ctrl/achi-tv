import { describe, expect, it } from "vitest";
import { assetRecord, effectiveRights, isOpenLicence, resolveEntityImage } from "@/server/assets/registry";
import { checkImageUrl } from "@/server/assets/sync";
import { findWikimediaCandidates, stripHtml } from "@/server/assets/wikimedia";

const upload = { url: "/media/2026/12/abc.webp", key: "media/2026/12/abc.webp" };

describe("resolveEntityImage (one rule for every surface)", () => {
  it("prefers a stored image, then the provider's official mark, then a placeholder", () => {
    expect(resolveEntityImage({ upload, externalLogoUrl: "https://r2.thesportsdb.com/a.png", externalProvider: "thesportsdb", externalId: "133604" })).toEqual({
      url: upload.url,
      origin: "upload",
      provider: "thesportsdb",
      providerId: "133604",
    });
    expect(resolveEntityImage({ externalLogoUrl: "https://r2.thesportsdb.com/a.png", externalProvider: "thesportsdb", externalId: "133604" }).origin).toBe("provider");
    expect(resolveEntityImage({})).toEqual({ url: null, origin: "none", provider: null, providerId: null });
  });
});

describe("assetRecord", () => {
  it("records a provider crest with its provider id and no permission on file", () => {
    const r = assetRecord("TEAM_CREST", { id: "t1", name: "Arsenal", sport: "football", externalLogoUrl: "https://r2.thesportsdb.com/a.png", externalProvider: "thesportsdb", externalId: "133604" });
    expect(r).toMatchObject({ origin: "provider", provider: "thesportsdb", providerId: "133604", sourceName: "TheSportsDB", sourceUrl: "https://www.thesportsdb.com/team/133604", rights: "TRADEMARK_UNCLEARED" });
  });

  it("records a Commons import as open licence with author and local path", () => {
    const r = assetRecord("ATHLETE_PHOTO", {
      id: "a1",
      name: "Islam Makhachev",
      sport: "ufc",
      upload: { ...upload, sourceName: "Wikimedia Commons · Wikidata Q18637676", author: "Jane Doe", license: "CC BY 3.0", licenseUrl: "https://creativecommons.org/licenses/by/3.0" },
    });
    expect(r).toMatchObject({ origin: "upload", localPath: upload.key, author: "Jane Doe", license: "CC BY 3.0", rights: "OPEN_LICENSE" });
  });

  it("treats an upload without licence information as unknown, and no image as a placeholder", () => {
    expect(assetRecord("TEAM_CREST", { id: "t", name: "X", sport: "football", upload }).rights).toBe("UNKNOWN");
    expect(assetRecord("TEAM_CREST", { id: "t", name: "Samarkand Lions", sport: "football" })).toMatchObject({ url: null, origin: "none", rights: "UNKNOWN" });
  });

  it("maps every sport category to its bundled, credited photograph", () => {
    const r = assetRecord("SPORT_IMAGE", { id: "s", name: "UFC", sport: "ufc", icon: "mma" });
    expect(r).toMatchObject({ origin: "static", sourceName: "Unsplash", license: "Unsplash License", rights: "OPEN_LICENSE" });
    expect(r.localPath).toMatch(/^public\/assets\/sports\/.+\.webp$/);
    expect(r.author).toBeTruthy();
  });

  it("applies an administrator's decision over the detected rights", () => {
    expect(effectiveRights({ rights: "TRADEMARK_UNCLEARED", rightsOverride: null })).toBe("TRADEMARK_UNCLEARED");
    expect(effectiveRights({ rights: "TRADEMARK_UNCLEARED", rightsOverride: "LICENSED" })).toBe("LICENSED");
  });
});

describe("isOpenLicence", () => {
  it.each(["CC BY 3.0", "CC BY-SA 4.0", "CC0", "Public domain", "cc-by-sa-2.0"])("accepts %s", (l) => expect(isOpenLicence(l)).toBe(true));
  it.each(["CC BY-NC 2.0", "CC BY-ND 4.0", "Fair use", "All rights reserved", "", null])("rejects %s", (l) => expect(isOpenLicence(l)).toBe(false));
});

describe("checkImageUrl", () => {
  const fake = (status: number, type: string) => (async () => new Response(status === 200 ? "x" : null, { status, headers: { "content-type": type } })) as unknown as typeof fetch;
  it("requires an image response", async () => {
    expect(await checkImageUrl("https://cdn.example/a.png", fake(200, "image/png"))).toEqual({ ok: true, status: 200 });
    expect(await checkImageUrl("https://cdn.example/a.png", fake(200, "text/html"))).toEqual({ ok: false, status: 200 });
    expect(await checkImageUrl("https://cdn.example/a.png", fake(404, "image/png"))).toEqual({ ok: false, status: 404 });
  });
  it("checks bundled files on disk", async () => {
    expect((await checkImageUrl("/assets/sports/football.webp")).ok).toBe(true);
    expect((await checkImageUrl("/assets/sports/does-not-exist.webp")).ok).toBe(false);
  });
});

describe("Wikimedia candidates", () => {
  const routes = (url: string) => {
    if (url.includes("wbsearchentities")) return { search: [{ id: "Q1" }, { id: "Q2" }, { id: "Q3" }] };
    if (url.includes("wbgetentities"))
      return {
        entities: {
          Q1: { id: "Q1", labels: { en: { value: "Islam Makhachev" } }, descriptions: { en: { value: "Russian mixed martial artist" } }, claims: { P18: [{ mainsnak: { datavalue: { value: "Makhachev.png" } } }] } },
          Q2: { id: "Q2", labels: { mul: { value: "Islam Makhachev" } }, descriptions: { en: { value: "painter" } }, claims: { P18: [{ mainsnak: { datavalue: { value: "Painter.jpg" } } }] } },
          Q3: { id: "Q3", labels: { en: { value: "No image" } }, claims: {} },
        },
      };
    if (url.includes("commons.wikimedia.org"))
      return {
        query: {
          normalized: [{ from: "File:Makhachev.png", to: "File:Makhachev.png" }],
          pages: {
            "1": { title: "File:Makhachev.png", imageinfo: [{ thumburl: "https://upload.wikimedia.org/m.png", descriptionurl: "https://commons.wikimedia.org/wiki/File:Makhachev.png", extmetadata: { LicenseShortName: { value: "CC BY 3.0" }, Artist: { value: '<a href="x">Jane &amp; Co</a>' }, LicenseUrl: { value: "https://creativecommons.org/licenses/by/3.0" } } }] },
            "2": { title: "File:Painter.jpg", imageinfo: [{ thumburl: "https://upload.wikimedia.org/p.jpg", extmetadata: { LicenseShortName: { value: "Fair use" }, NonFree: { value: "true" } } }] },
          },
        },
      };
    throw new Error(`unexpected ${url}`);
  };
  const fetchImpl = (async (url: string) => new Response(JSON.stringify(routes(url)), { headers: { "content-type": "application/json" } })) as unknown as typeof fetch;

  it("returns only freely licensed images, with author and licence, sport matches first", async () => {
    const c = await findWikimediaCandidates("ATHLETE_PHOTO", "Islam Makhachev", "ufc", fetchImpl);
    expect(c).toHaveLength(1);
    expect(c[0]).toMatchObject({ qid: "Q1", license: "CC BY 3.0", author: "Jane & Co", matchesSport: true, thumbUrl: "https://upload.wikimedia.org/m.png" });
  });

  it("does not search for sport category images", async () => {
    expect(await findWikimediaCandidates("SPORT_IMAGE", "Football", "football", fetchImpl)).toEqual([]);
  });

  it("strips HTML from Commons metadata", () => {
    expect(stripHtml('<span class="x">A&nbsp;B</span>')).toBe("A B");
    expect(stripHtml("")).toBeNull();
  });
});
