import { describe, expect, it } from "vitest";
// @ts-expect-error — plain ESM helper script without type declarations
import { collectAdminKeys, placeholders } from "../../scripts/admin-i18n-keys.mjs";
import { ADMIN_MESSAGES, adminTranslator } from "@/lib/i18n/admin";

const keys = collectAdminKeys() as Map<string, string>;
const placeholdersOf = placeholders as (s: string) => string[];

describe("admin panel translations", () => {
  it("finds the admin texts", () => {
    expect(keys.size).toBeGreaterThan(400);
    expect(keys.has("Takedown requests")).toBe(true);
    expect(keys.has("Super administrator")).toBe(true);
  });

  for (const [locale, dict] of Object.entries(ADMIN_MESSAGES)) {
    it(`${locale}: every admin text is translated`, () => {
      const missing = [...keys.keys()].filter((k) => !dict[k]?.trim());
      expect(missing, `missing in ${locale}`).toEqual([]);
    });

    it(`${locale}: placeholders match the English text`, () => {
      const wrong = [...keys.keys()].filter((k) => dict[k] && placeholdersOf(dict[k]!).join() !== placeholdersOf(k).join());
      expect(wrong, `placeholder mismatch in ${locale}`).toEqual([]);
    });

    it(`${locale}: has no stale keys`, () => {
      const stale = Object.keys(dict).filter((k) => !keys.has(k));
      expect(stale, `unused keys in ${locale}`).toEqual([]);
    });
  }

  it("interpolates and falls back to English", () => {
    expect(adminTranslator("ru")("Users: {n}", { n: 5 })).toBe("Пользователей: 5");
    expect(adminTranslator("en")("Users: {n}", { n: 5 })).toBe("Users: 5");
    expect(adminTranslator("ru")("Not a key")).toBe("Not a key");
    expect(adminTranslator("ru")("Takedown requests")).toMatch(/[а-яё]/i);
  });
});
