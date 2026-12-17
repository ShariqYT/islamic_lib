import { describe, expect, it } from "vitest";
import { completeKhatamSurah, parseKhatamPlan, updateKhatamPosition, type KhatamPlan } from "@/lib/quran/khatam";

const plan: KhatamPlan = { days: 604, startDate: "2026-01-01", done: [], createdAt: 1 };
describe("khatam reading progress", () => {
  it("records a position without assuming earlier verses or portions were read", () => {
    const updated = updateKhatamPosition(plan, 2, 100);
    expect(updated.position).toEqual({ surah: 2, verse: 100 });
    expect(updated.done).toEqual([]);
    expect(updateKhatamPosition(updated, 2, 999)).toBe(updated);
  });
  it("completes only portions fully covered by explicitly completed surahs", () => {
    const skipped = completeKhatamSurah(plan, 2);
    expect(skipped.completedSurahs).toEqual([2]);
    expect(skipped.done).not.toContain(1);
    const next = completeKhatamSurah(skipped, 1);
    expect(next.done).toContain(1);
    expect(next.completedSurahs).toEqual([1, 2]);
    expect(completeKhatamSurah(next, 2)).toBe(next);
  });
  it("migrates older plans and rejects invalid stored reading positions", () => {
    expect(parseKhatamPlan(JSON.stringify(plan))?.completedSurahs).toEqual([]);
    expect(parseKhatamPlan(JSON.stringify({ ...plan, position: { surah: 1, verse: 8 }, completedSurahs: [1, 1, 115] }))?.position).toBeUndefined();
    expect(parseKhatamPlan(JSON.stringify({ ...plan, position: { surah: 1, verse: 7 }, completedSurahs: [1, 1, 115] }))?.completedSurahs).toEqual([1]);
  });
});
