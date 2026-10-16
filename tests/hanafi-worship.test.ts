import { describe, expect, it } from "vitest";
import { hanafiPrayers, voluntaryPrayers } from "@/lib/worship/hanafi";
import { duas } from "@/lib/worship/duas";
import chapters from "@/lib/worship/hisn-index.json";
import { hisnResponseSchema, safeHisnAudio } from "@/lib/worship/hisn";

describe("Hanafi prayer routines", () => {
  it("keeps the requested complete routines and distinguishes optional units", () => {
    expect(hanafiPrayers.map((prayer) => prayer.units.reduce((sum, unit) => sum + unit.count, 0))).toEqual([4, 12, 8, 7, 17, 14]);
    expect(hanafiPrayers.map((prayer) => prayer.units.filter((unit) => unit.kind === "Fard").reduce((sum, unit) => sum + unit.count, 0))).toEqual([2, 4, 4, 3, 4, 2]);
    expect(hanafiPrayers.find((prayer) => prayer.name === "Isha")?.units.find((unit) => unit.kind === "Wajib")?.count).toBe(3);
    expect(voluntaryPrayers).toHaveLength(5);
  });
});
describe("expanded dua collections", () => {
  it("includes 40 unique local selections and the 132-chapter source index", () => {
    expect(duas).toHaveLength(40);
    expect(new Set(duas.map((dua) => dua.id)).size).toBe(40);
    expect(chapters).toHaveLength(132);
    expect(chapters.map((chapter) => chapter.id)).toEqual(Array.from({ length: 132 }, (_, i) => i + 1));
  });
  it("validates external content and never accepts arbitrary audio origins", () => {
    expect(hisnResponseSchema.safeParse({ Chapter: [{ ID: 33, ARABIC_TEXT: "سبحان ربي العظيم" }] }).success).toBe(true);
    expect(hisnResponseSchema.safeParse({ Chapter: [{ ID: "bad", ARABIC_TEXT: {} }] }).success).toBe(false);
    expect(safeHisnAudio("http://www.hisnmuslim.com/audio/ar/33.mp3")).toBe("https://www.hisnmuslim.com/audio/ar/33.mp3");
    expect(safeHisnAudio("https://evil.test/audio/ar/33.mp3")).toBeNull();
    expect(safeHisnAudio("javascript:alert(1)")).toBeNull();
    expect(safeHisnAudio("https://www.hisnmuslim.com/not-a-recording")).toBeNull();
  });
});
