import { describe, expect, it } from "vitest";
import { getDictionary } from "@/lib/i18n";
import { LOCALES, normalizeLocale, pickLocalized } from "@/lib/i18n/config";
import { botTexts } from "@/bot/texts";
import { EVENT_STATUSES } from "@/lib/status";
import { countLabel, formatDate, formatTime, pluralForm } from "@/lib/format";

/** Flattens a nested dictionary into "a.b.c" → value pairs (functions are reported by name). */
function flatten(obj: unknown, prefix = ""): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj as Record<string, unknown>)) {
    const key = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === "object") Object.assign(out, flatten(v, key));
    else out[key] = v;
  }
  return out;
}

describe("site dictionaries", () => {
  const en = flatten(getDictionary("en"));

  it("supports exactly uz, tr, en and ru", () => {
    expect([...LOCALES].sort()).toEqual(["en", "ru", "tr", "uz"]);
  });

  it.each(LOCALES)("%s has every key with a non-empty value", (locale) => {
    const d = flatten(getDictionary(locale));
    expect(Object.keys(d).sort()).toEqual(Object.keys(en).sort());
    for (const [k, v] of Object.entries(d)) expect(String(v).trim(), `${locale}.${k}`).not.toBe("");
  });

  it("uses the agreed status translations", () => {
    const expected = {
      en: ["Scheduled", "Live", "Half-time", "Finished", "Postponed", "Cancelled", "Suspended"],
      uz: ["Rejalashtirilgan", "Jonli efirda", "Tanaffus", "Yakunlandi", "Qoldirildi", "Bekor qilindi", "Toʻxtatildi"],
      tr: ["Planlandı", "Canlı", "Devre Arası", "Tamamlandı", "Ertelendi", "İptal Edildi", "Durduruldu"],
      ru: ["Запланирован", "В прямом эфире", "Перерыв", "Завершён", "Перенесён", "Отменён", "Приостановлен"],
    } as const;
    const order = ["SCHEDULED", "LIVE", "HALF_TIME", "FINISHED", "POSTPONED", "CANCELLED", "SUSPENDED"] as const;
    for (const locale of LOCALES) {
      const s = getDictionary(locale).status;
      expect(Object.keys(s).sort()).toEqual([...EVENT_STATUSES].sort());
      expect(order.map((c) => s[c])).toEqual(expected[locale]);
    }
  });

  it("keeps Russian text in Cyrillic", () => {
    const ru = getDictionary("ru");
    expect(ru.nav.schedule).toMatch(/^[Ѐ-ӿ ]+$/);
    expect(ru.status.FINISHED).toBe("Завершён");
  });
});

describe("bot texts", () => {
  const keys = (l: (typeof LOCALES)[number]) => Object.keys(flatten(botTexts(l))).sort();
  it.each(LOCALES)("%s bot texts match the English keys", (locale) => {
    expect(keys(locale)).toEqual(keys("en"));
    expect(botTexts(locale).welcome("Ali")).toContain("Ali");
  });
});

describe("plurals and formatting", () => {
  it("inflects Russian counts", () => {
    const spec = getDictionary("ru").common.views;
    expect(pluralForm(1, "ru", spec)).toBe("просмотр");
    expect(pluralForm(21, "ru", spec)).toBe("просмотр");
    expect(pluralForm(3, "ru", spec)).toBe("просмотра");
    expect(pluralForm(5, "ru", spec)).toBe("просмотров");
    expect(pluralForm(11, "ru", spec)).toBe("просмотров");
    expect(pluralForm(12_000, "ru", spec)).toBe("просмотров");
  });

  it("inflects English and leaves invariant languages alone", () => {
    expect(pluralForm(1, "en", getDictionary("en").common.views)).toBe("view");
    expect(pluralForm(2, "en", getDictionary("en").common.views)).toBe("views");
    expect(pluralForm(7, "tr", getDictionary("tr").common.views)).toBe("izlenme");
  });

  it("formats Russian dates and numbers with ru-RU conventions", () => {
    const d = formatDate("2026-12-10T12:00:00Z", "ru", "Europe/Moscow", { weekday: undefined, month: "long" });
    expect(d).toMatch(/декабря/);
    expect(formatTime("2026-12-10T12:00:00Z", "ru", "Europe/Moscow")).toBe("15:00");
    expect(countLabel(1500, "ru", getDictionary("ru").common.views)).toMatch(/^1,5\sтыс\.\sпросмотров$/u);
  });
});

describe("locale helpers", () => {
  it("normalizes Telegram language codes, including Russian", () => {
    expect(normalizeLocale("ru")).toBe("ru");
    expect(normalizeLocale("ru-RU")).toBe("ru");
    expect(normalizeLocale("de", "uz")).toBe("uz");
  });

  it("falls back to English when a localized value has no Russian yet", () => {
    expect(pickLocalized({ uz: "Futbol", tr: "Futbol", en: "Football" }, "ru")).toBe("Football");
    expect(pickLocalized({ uz: "Futbol", tr: "Futbol", en: "Football", ru: "Футбол" }, "ru")).toBe("Футбол");
  });
});
