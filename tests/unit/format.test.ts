import { describe, expect, it } from "vitest";
import { addDays, countdownParts, dayKey, formatDate, formatTime, safeTimeZone, slugify, startOfDayInTz, utcToZonedLocal, zonedLocalToUtc } from "@/lib/format";
import { formatDateTime as adminFormat } from "@/lib/admin-format";

describe("time zones", () => {
  it("converts wall-clock times to UTC for fixed-offset zones", () => {
    expect(zonedLocalToUtc("2026-12-12T20:00", "Asia/Tashkent").toISOString()).toBe("2026-12-12T15:00:00.000Z"); // UTC+5
    expect(zonedLocalToUtc("2026-12-12T20:00", "Europe/Istanbul").toISOString()).toBe("2026-12-12T17:00:00.000Z"); // UTC+3
  });

  it("handles daylight-saving time", () => {
    expect(zonedLocalToUtc("2026-07-01T12:00", "Europe/London").toISOString()).toBe("2026-07-01T11:00:00.000Z"); // BST
    expect(zonedLocalToUtc("2026-12-01T12:00", "Europe/London").toISOString()).toBe("2026-12-01T12:00:00.000Z"); // GMT
    expect(zonedLocalToUtc("2026-07-04T20:00", "America/New_York").toISOString()).toBe("2026-07-05T00:00:00.000Z");
  });

  it("round-trips through utcToZonedLocal", () => {
    const local = "2026-03-29T09:30";
    expect(utcToZonedLocal(zonedLocalToUtc(local, "Europe/Berlin"), "Europe/Berlin")).toBe(local);
  });

  it("computes the local day of an instant", () => {
    const instant = new Date("2026-12-12T21:30:00Z");
    expect(dayKey(instant, "UTC")).toBe("2026-12-12");
    expect(dayKey(instant, "Asia/Tashkent")).toBe("2026-12-13");
  });

  it("finds local midnight in UTC", () => {
    expect(startOfDayInTz("2026-12-13", "Asia/Tashkent").toISOString()).toBe("2026-12-12T19:00:00.000Z");
  });

  it("formats in the viewer's zone with 24h clock", () => {
    expect(formatTime("2026-12-12T15:00:00Z", "en", "Asia/Tashkent")).toBe("20:00");
    expect(formatTime("2026-12-12T15:00:00Z", "tr", "Europe/Istanbul")).toBe("18:00");
  });

  it("formats Uzbek dates without depending on the runtime's ICU data", () => {
    const d = "2026-12-09T17:05:00Z"; // Wednesday 22:05 in Tashkent
    expect(formatDate(d, "uz", "Asia/Tashkent")).toBe("Chor, 9-dek");
    expect(formatDate(d, "uz", "Asia/Tashkent", { weekday: "long", month: "long" })).toBe("chorshanba, 9-dekabr");
    expect(formatDate(d, "uz", "Asia/Tashkent", { weekday: undefined, month: "long", year: "numeric" })).toBe("9-dekabr, 2026");
    expect(formatDate("2026-12-31T20:00:00Z", "uz", "Asia/Tashkent")).toBe("Jum, 1-yan");
  });

  it("falls back on invalid zones", () => {
    expect(safeTimeZone("Not/AZone")).toBe("Asia/Tashkent");
    expect(safeTimeZone("Europe/Istanbul")).toBe("Europe/Istanbul");
    expect(adminFormat(null, "UTC")).toBe("—");
  });
});

describe("calendar helpers", () => {
  it("adds days across month and year boundaries", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
  });

  it("splits a countdown and never goes negative", () => {
    const now = Date.UTC(2026, 0, 1);
    expect(countdownParts(new Date(now + (2 * 86400 + 3 * 3600 + 4 * 60 + 5) * 1000), now)).toMatchObject({ days: 2, hours: 3, minutes: 4, seconds: 5 });
    expect(countdownParts(new Date(now - 1000), now).total).toBe(0);
  });
});

describe("slugify", () => {
  it("transliterates Turkish and Uzbek characters", () => {
    expect(slugify("Galatasaray – Fenerbahçe Şampiyonlar Ligi")).toBe("galatasaray-fenerbahce-sampiyonlar-ligi");
    expect(slugify("Oʻzbekiston Superligasi")).toBe("ozbekiston-superligasi");
    expect(slugify("İstanbul")).toBe("istanbul");
  });
  it("produces safe slugs", () => {
    expect(slugify("  <script>alert(1)</script>  ")).toBe("script-alert-1-script");
    expect(slugify("a".repeat(200))).toHaveLength(80);
  });
});
