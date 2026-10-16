import { describe, expect, it } from "vitest";
import { slugCandidates } from "@/lib/catalog/slug";
import { adminTrackUpdateSchema } from "@/lib/validation/admin-catalog";
import { dailyDua, duas } from "@/lib/worship/duas";
import { prayerSteps } from "@/lib/worship/prayer";

describe("multilingual track URLs", () => {
  const slug = "fiya-hubbun-nasheed-في-حب-b1dd6fd9ff";
  it("accepts both percent-encoded and decoded Arabic slugs", () => {
    expect(slugCandidates(encodeURIComponent(slug))).toContain(slug);
    expect(slugCandidates(slug)).toContain(slug);
    expect(adminTrackUpdateSchema.parse({ slug }).slug).toBe(slug);
  });
  it("keeps both composed and legacy decomposed spellings", () => {
    expect(slugCandidates("أمل")).toContain("أمل".normalize("NFKD"));
    expect(slugCandidates("أمل".normalize("NFKD"))).toContain("أمل");
  });
  it("does not throw on broken percent escapes", () => {
    expect(slugCandidates("bad%ZZ")).toEqual(["bad%ZZ"]);
  });
  it("rejects URL syntax and empty or overlong admin slugs", () => {
    for (const value of ["", "a/b", "hello?query", "a#b", "a b", "a--b", "-a", "a-", "a".repeat(201)]) {
      expect(adminTrackUpdateSchema.safeParse({ slug: value }).success).toBe(false);
    }
    expect(adminTrackUpdateSchema.parse({ slug: "My-Track" }).slug).toBe("my-track");
    expect(adminTrackUpdateSchema.safeParse({ title: "New name" }).success).toBe(true);
  });
});
describe("worship learning content", () => {
  it("rotates daily, is deterministic, and handles invalid dates", () => {
    expect(dailyDua("2026-10-16")).toEqual(dailyDua("2026-10-16"));
    expect(dailyDua("2026-10-17").id).not.toBe(dailyDua("2026-10-16").id);
    expect(duas).toContain(dailyDua("invalid"));
  });
  it("provides unique sourced duas with Arabic and learning aids", () => {
    expect(new Set(duas.map((dua) => dua.id)).size).toBe(duas.length);
    for (const dua of duas) {
      expect(dua.arabic).toMatch(/[\u0600-\u06ff]/);
      expect(dua.source).toContain("Qur’an");
      expect(dua.transliteration.length).toBeGreaterThan(5);
      expect(dua.meaning.length).toBeGreaterThan(5);
    }
  });
  it("covers two prostrations, final testimony, blessings and closing", () => {
    expect(prayerSteps.filter((step) => step.pose === "prostrate")).toHaveLength(2);
    expect(prayerSteps.map((step) => step.name)).toEqual(expect.arrayContaining(["Tashahhud", "Salawat", "Taslim"]));
  });
});
