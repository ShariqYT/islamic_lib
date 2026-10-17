import { describe, expect, it } from "vitest";
import { dictionaries } from "@/lib/i18n/dictionaries";
import { fill } from "@/lib/i18n/fill";
import { isLocale, localeDetails, locales } from "@/lib/i18n/locales";
import { translationLanguages } from "@/lib/translation/shared";

function keys(value: unknown, prefix = ""): string[] {
  if (typeof value === "string") return [prefix];
  return Object.entries(value as Record<string, unknown>).flatMap(([key, child]) => keys(child, prefix ? `${prefix}.${key}` : key));
}

function read(dictionary: unknown, key: string): string {
  return key.split(".").reduce<unknown>((node, part) => (node as Record<string, unknown>)[part], dictionary) as string;
}

const placeholders = (text: string) => (text.match(/\{\w+\}/g) ?? []).sort();
const firstPassLocales = ["hi", "bn", "id", "tr", "fr", "es", "zh"] as const;

describe("interface languages", () => {
  it("offers the full locale set and preserves right-to-left metadata", () => {
    expect(locales).toEqual(["en", "hi", "bn", "ur", "ar", "id", "tr", "fr", "es", "zh"]);
    expect(localeDetails.ur.dir).toBe("rtl");
    expect(localeDetails.ar.dir).toBe("rtl");
    expect(localeDetails.hi.dir).toBe("ltr");
    expect(localeDetails.bn.dir).toBe("ltr");
    expect(localeDetails.zh.name).toBe("简体中文");
    expect(isLocale("ur")).toBe(true);
    expect(isLocale("fr")).toBe(true);
    expect(isLocale("zh")).toBe(true);
    expect(isLocale("xx")).toBe(false);
  });

  it("clearly marks machine-translated locales as unreviewed", () => {
    for (const locale of firstPassLocales) expect(localeDetails[locale].reviewed).toBe(false);
    expect(localeDetails.en.reviewed).toBe(true);
    expect(localeDetails.ur.reviewed).toBe(true);
    expect(localeDetails.ar.reviewed).toBe(true);
  });

  it("localizes the prayer and dua links across all interface dictionaries", () => {
    for (const locale of locales.filter((item) => item !== "en")) {
      expect(dictionaries[locale].routes.prayerGuide).not.toBe(dictionaries.en.routes.prayerGuide);
      expect(dictionaries[locale].routes.dua).not.toBe(dictionaries.en.routes.dua);
    }
  });

  it("offers each first-pass locale as a Google translation target", () => {
    const targets = translationLanguages.map(({ id }) => id);
    for (const locale of firstPassLocales) expect(targets).toContain(locale);
  });

  it("translates every key in every locale and keeps placeholders intact", () => {
    const english = keys(dictionaries.en).sort();
    for (const locale of locales.filter((item) => item !== "en")) {
      expect(keys(dictionaries[locale]).sort()).toEqual(english);
      for (const key of english) {
        expect(placeholders(read(dictionaries[locale], key)), `${locale}:${key}`).toEqual(placeholders(read(dictionaries.en, key)));
        expect(read(dictionaries[locale], key).trim(), `${locale}:${key}`).not.toBe("");
      }
    }
  });

  it("fills placeholders", () => {
    expect(fill("{count} recordings", { count: 3 })).toBe("3 recordings");
    expect(fill("Day {day} of {days}", { day: 2 })).toBe("Day 2 of {days}");
  });
});
