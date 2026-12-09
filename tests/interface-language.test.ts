import { describe, expect, it } from "vitest";
import { dictionaries } from "@/lib/i18n/dictionaries";
import { fill } from "@/lib/i18n/fill";
import { isLegacyLocale, isLocale, locales } from "@/lib/i18n/locales";
import { catalogLanguages } from "@/lib/validation/catalog";

describe("English website interface", () => {
  it("serves only English while still recognizing old locale links", () => {
    expect(locales).toEqual(["en"]);
    expect(isLocale("en")).toBe(true);
    expect(isLocale("ur")).toBe(false);
    expect(isLegacyLocale("ur")).toBe(true);
    expect(isLegacyLocale("xx")).toBe(false);
    expect(Object.keys(dictionaries)).toEqual(["en"]);
  });
  it("keeps recording content languages separate from interface language", () => {
    expect(catalogLanguages).toContain("English");
    expect(catalogLanguages).toContain("Arabic");
    expect(catalogLanguages).toContain("Urdu");
  });
  it("fills English placeholders", () => {
    expect(fill("{count} recordings", { count: 3 })).toBe("3 recordings");
  });
});
