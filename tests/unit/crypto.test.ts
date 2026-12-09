import { describe, expect, it } from "vitest";
import { decrypt, encrypt, randomToken, safeEqual, sha256, signToken, verifyToken } from "@/server/crypto";

describe("encrypt / decrypt (AES-256-GCM)", () => {
  it("round-trips UTF-8 text", () => {
    const secret = "https://cdn.example.test/live/master.m3u8?key=sécret-ключ";
    const enc = encrypt(secret);
    expect(enc).toMatch(/^v1\./);
    expect(enc).not.toContain("cdn.example.test");
    expect(decrypt(enc)).toBe(secret);
  });

  it("uses a fresh IV for every encryption", () => {
    expect(encrypt("same")).not.toBe(encrypt("same"));
  });

  it("rejects tampered ciphertext (authentication tag)", () => {
    const [v, iv, tag, ct] = encrypt("payload").split(".");
    const flipped = Buffer.from(ct!, "base64url");
    flipped[0] = flipped[0]! ^ 0xff;
    expect(() => decrypt([v, iv, tag, flipped.toString("base64url")].join("."))).toThrow();
  });

  it("rejects malformed payloads", () => {
    expect(() => decrypt("not-encrypted")).toThrow(/Malformed/);
  });
});

describe("signed tokens", () => {
  const exp = () => Math.floor(Date.now() / 1000) + 60;

  it("verifies a valid token and returns its payload", () => {
    const t = signToken({ s: "src", e: "evt", exp: exp() });
    expect(verifyToken<{ s: string; e: string }>(t)).toMatchObject({ s: "src", e: "evt" });
  });

  it("rejects an expired token", () => {
    expect(verifyToken(signToken({ exp: Math.floor(Date.now() / 1000) - 1 }))).toBeNull();
  });

  it("rejects a token whose payload was modified", () => {
    const t = signToken({ s: "src", exp: exp() });
    const [, sig] = t.split(".");
    const forged = Buffer.from(JSON.stringify({ s: "other", exp: exp() })).toString("base64url");
    expect(verifyToken(`${forged}.${sig}`)).toBeNull();
  });

  it("rejects garbage", () => {
    expect(verifyToken("")).toBeNull();
    expect(verifyToken("a.b")).toBeNull();
  });
});

describe("helpers", () => {
  it("sha256 is deterministic hex", () => {
    expect(sha256("abc")).toBe("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
  });
  it("randomToken is url-safe and unique", () => {
    const a = randomToken();
    expect(a).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(randomToken()).not.toBe(a);
  });
  it("safeEqual compares in constant time and handles length mismatch", () => {
    expect(safeEqual("abc", "abc")).toBe(true);
    expect(safeEqual("abc", "abd")).toBe(false);
    expect(safeEqual("abc", "abcd")).toBe(false);
  });
});
