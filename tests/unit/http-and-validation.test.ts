import { describe, expect, it } from "vitest";
import { z } from "zod";
import { ApiError, assertSameOrigin, toApiError } from "@/server/http";
import { safeLink } from "@/server/services/content";
import { safeNext } from "@/lib/safe-next";
import { fieldErrors, ApiClientError } from "@/lib/api-client";
import { eventInput, licenseInput, registerSchema, settingsInput, takedownSchema } from "@/server/validation";
import { rateLimit, resetRateLimits } from "@/server/rate-limit";

const req = (method: string, headers: Record<string, string>) => new Request("http://localhost:3000/api/x", { method, headers });

describe("CSRF origin check", () => {
  it("allows safe methods and same-origin writes", () => {
    expect(() => assertSameOrigin(req("GET", { cookie: "achi_session=x", origin: "https://evil.test" }))).not.toThrow();
    expect(() => assertSameOrigin(req("POST", { cookie: "achi_session=x", origin: "http://localhost:3000" }))).not.toThrow();
  });
  it("blocks cross-origin cookie-authenticated writes", () => {
    expect(() => assertSameOrigin(req("POST", { cookie: "achi_session=x", origin: "https://evil.test" }))).toThrow(ApiError);
    expect(() => assertSameOrigin(req("DELETE", { cookie: "achi_session=x" }))).toThrow(/origin/i);
  });
  it("allows bearer-token clients (Mini App) and cookieless server clients", () => {
    expect(() => assertSameOrigin(req("POST", { authorization: "Bearer t", origin: "https://web.telegram.org" }))).not.toThrow();
    expect(() => assertSameOrigin(req("POST", {}))).not.toThrow();
  });
});

describe("error mapping", () => {
  it("maps Zod errors to 422 with field paths", () => {
    const err = toApiError(z.object({ a: z.object({ b: z.string() }) }).safeParse({ a: { b: 1 } }).error);
    expect(err.status).toBe(422);
    expect(err.details).toEqual([expect.objectContaining({ path: "a.b" })]);
  });
  it("hides unexpected errors", () => {
    const err = toApiError(new Error("db password is hunter2"));
    expect(err.status).toBe(500);
    expect(err.message).not.toContain("hunter2");
  });
  it("turns 422 details into a field map on the client", () => {
    expect(fieldErrors(new ApiClientError(422, "VALIDATION_ERROR", "x", [{ path: "email", message: "Invalid email" }]))).toEqual({ email: "Invalid email" });
    expect(fieldErrors(new Error("x"))).toEqual({});
  });
});

describe("link safety", () => {
  it("accepts relative paths and http(s) only", () => {
    expect(safeLink("/live")).toBe("/live");
    expect(safeLink("https://t.me/achitv")).toBe("https://t.me/achitv");
    expect(safeLink(null)).toBeNull();
    expect(() => safeLink("javascript:alert(1)")).toThrow();
    expect(() => safeLink("//evil.test/x")).toThrow();
  });
  it("only redirects to same-site paths after sign-in", () => {
    expect(safeNext("/profile", "/")).toBe("/profile");
    expect(safeNext("https://evil.test", "/")).toBe("/");
    expect(safeNext("//evil.test", "/")).toBe("/");
    expect(safeNext("/\\evil.test", "/")).toBe("/");
    expect(safeNext("/ok\r\nSet-Cookie: x", "/")).toBe("/");
    expect(safeNext(undefined, "/home")).toBe("/home");
  });
});

describe("input validation", () => {
  it("requires strong-enough registration input", () => {
    expect(registerSchema.safeParse({ email: "a@b.co", password: "short", displayName: "Al" }).success).toBe(false);
    expect(registerSchema.safeParse({ email: "a@b.co", password: "long-enough-pass", displayName: "Ali" }).success).toBe(true);
  });
  it("rejects unknown time zones and malformed times for events", () => {
    const base = { title: "Final", sportId: "s", startDate: "2026-12-12", startTime: "20:00", timezone: "Asia/Tashkent" };
    expect(eventInput.safeParse(base).success).toBe(true);
    expect(eventInput.safeParse({ ...base, timezone: "Mars/Olympus" }).success).toBe(false);
    expect(eventInput.safeParse({ ...base, startTime: "8pm" }).success).toBe(false);
    expect(eventInput.safeParse({ ...base, participants: [{ side: "HOME" }] }).success).toBe(false);
  });
  it("validates license territories", () => {
    const base = { licensor: "Rights Co", reference: "R-1", validFrom: "2026-01-01" };
    expect(licenseInput.safeParse({ ...base, territories: ["uz", "WORLD"] }).success).toBe(true);
    expect(licenseInput.safeParse({ ...base, territories: ["Uzbekistan"] }).success).toBe(false);
  });
  it("rejects non-http social links and requires a sworn takedown statement", () => {
    expect(settingsInput.safeParse({ socialLinks: [{ network: "telegram", url: "javascript:alert(1)" }] }).success).toBe(false);
    const td = { name: "Rights Owner", email: "legal@rights.test", rightsHolder: "League", infringingUrl: "https://achi.example/events/x", description: "This stream is not licensed for distribution." };
    expect(takedownSchema.safeParse(td).success).toBe(false);
    expect(takedownSchema.safeParse({ ...td, sworn: true }).success).toBe(true);
  });
});

describe("rate limiting (in-memory fallback)", () => {
  it("allows up to the limit per window then blocks", async () => {
    resetRateLimits();
    const results = [];
    for (let i = 0; i < 4; i++) results.push((await rateLimit("unit:test", 3, 60)).allowed);
    expect(results).toEqual([true, true, true, false]);
    expect((await rateLimit("unit:other", 3, 60)).allowed).toBe(true);
  });
});
