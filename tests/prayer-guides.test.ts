import { describe, expect, it } from "vitest";
import { buildRakahs, findPrayerGuide, guideHref, prayerGuides } from "@/lib/worship/prayer-guides";

describe("dedicated Hanafi prayer guides", () => {
  it("gives every block a unique URL and exactly one section per rak‘ah", () => {
    expect(new Set(prayerGuides.map(guideHref)).size).toBe(prayerGuides.length);
    for (const guide of prayerGuides) {
      const rakahs = buildRakahs(guide);
      expect(rakahs).toHaveLength(guide.count);
      expect(rakahs.map((rakah) => rakah.number)).toEqual(Array.from({ length: guide.count }, (_, i) => i + 1));
      for (const rakah of rakahs) {
        expect(new Set(rakah.steps.map((step) => step.key)).size).toBe(rakah.steps.length);
        expect(rakah.steps.filter((step) => step.pose === "prostrate")).toHaveLength(2);
      }
      expect(rakahs.at(-1)?.ending).toBe("salam");
    }
  });
  it("Asr Fard has four sections with distinct recitation and sitting rules", () => {
    const guide = findPrayerGuide("asr", "fard")!;
    const rakahs = buildRakahs(guide);
    expect(rakahs).toHaveLength(4);
    expect(rakahs.map((r) => r.steps.some((s) => s.key === "surah"))).toEqual([true, true, false, false]);
    expect(rakahs.map((r) => r.ending)).toEqual(["continue", "tashahhud", "continue", "salam"]);
    expect(rakahs.map((r) => r.steps.some((s) => s.name === "Niyyah & takbir"))).toEqual([true, false, false, false]);
    expect(rakahs[1].steps.some((s) => s.name === "Salawat")).toBe(false);
    expect(rakahs[3].steps.some((s) => s.name === "Salawat")).toBe(true);
  });
  it("Maghrib ends in its third unit and Witr adds Qunut only before the third bow", () => {
    expect(buildRakahs(findPrayerGuide("maghrib", "fard")!).map((r) => r.ending)).toEqual(["continue", "tashahhud", "salam"]);
    const witr = buildRakahs(findPrayerGuide("isha", "witr")!);
    expect(witr.map((r) => r.steps.some((s) => s.key === "qunut"))).toEqual([false, false, true]);
    expect(witr[2].steps.findIndex((s) => s.key === "qunut")).toBeLessThan(witr[2].steps.findIndex((s) => s.name === "Ruku‘"));
    expect(witr.every((r) => r.steps.some((s) => s.key === "surah"))).toBe(true);
  });
  it("distinguishes four-unit confirmed and non-emphasized Sunnah", () => {
    const confirmed = buildRakahs(findPrayerGuide("dhuhr", "sunnah-1")!);
    const unconfirmed = buildRakahs(findPrayerGuide("asr", "sunnah-1")!);
    expect(confirmed.every((r) => r.steps.some((s) => s.key === "surah"))).toBe(true);
    expect(confirmed[1].steps.some((s) => s.name === "Salawat")).toBe(false);
    expect(unconfirmed[1].steps.some((s) => s.name === "Salawat")).toBe(true);
    expect(unconfirmed[2].steps.some((s) => s.name === "Thana / Sana")).toBe(true);
  });
  it("eight-unit Tahajjud has four independent pairs, not one eight-unit prayer", () => {
    const rakahs = buildRakahs(findPrayerGuide("tahajjud", "8-rakahs")!);
    expect(rakahs.map((r) => r.ending)).toEqual(["continue", "salam", "continue", "salam", "continue", "salam", "continue", "salam"]);
    expect(rakahs.filter((r) => r.steps.some((s) => s.name === "Niyyah & takbir"))).toHaveLength(4);
  });
  it("followers do not receive instructions to recite Quran behind the imam", () => {
    for (const guide of [findPrayerGuide("asr", "fard")!, findPrayerGuide("jumuah", "fard")!]) {
      const rakahs = buildRakahs(guide, true);
      expect(rakahs.every((r) => !r.steps.some((s) => s.key === "surah"))).toBe(true);
      expect(rakahs.every((r) => r.steps.find((s) => s.name === "Qiyam")?.arabic === "")).toBe(true);
    }
    expect(findPrayerGuide("unknown", "fard")).toBeUndefined();
  });
});
