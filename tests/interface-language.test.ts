import { describe, expect, it } from "vitest";
import { dictionaries } from "@/lib/i18n/dictionaries";
import { fill } from "@/lib/i18n/fill";
import { isLocale, localeDetails, locales } from "@/lib/i18n/locales";

function keys(value: unknown, prefix = ""): string[] {
  if (typeof value === "string") return [prefix];
  return Object.entries(value as Record<string, unknown>).flatMap(([key, child]) => keys(child, prefix ? `${prefix}.${key}` : key));
}

describe("interface languages", () => {
  it("offers English, Urdu and Arabic, the last two right-to-left", () => {
    expect(locales).toEqual(["en", "ur", "ar"]);
    expect(localeDetails.ur.dir).toBe("rtl");
    expect(localeDetails.ar.dir).toBe("rtl");
    expect(isLocale("ur")).toBe(true);
    expect(isLocale("fr")).toBe(false);
  });

  it("translates every key, keeping placeholders intact", () => {
    const english = keys(dictionaries.en).sort();
    for (const locale of ["ur", "ar"] as const) {
      expect(keys(dictionaries[locale]).sort()).toEqual(english);
      for (const key of english) {
        const read = (dictionary: unknown) => key.split(".").reduce<unknown>((node, part) => (node as Record<string, unknown>)[part], dictionary) as string;
        const placeholders = (text: string) => (text.match(/\{\w+\}/g) ?? []).sort();
        expect(placeholders(read(dictionaries[locale])), `${locale}:${key}`).toEqual(placeholders(read(dictionaries.en)));
        expect(read(dictionaries[locale]).trim(), `${locale}:${key}`).not.toBe("");
      }
    }
  });

  it("fills placeholders", () => {
    expect(fill("{count} recordings", { count: 3 })).toBe("3 recordings");
    expect(fill("Day {day} of {days}", { day: 2 })).toBe("Day 2 of {days}");
  });
});
