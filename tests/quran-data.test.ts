import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  dayIndex, duaOfTheDay, globalVerseNumber, isValidVerse, localDateKey, parseVerseRange, quranicDuas, recitationUrl,
  showsBasmalahHeader, surahVerseCounts, surroundingDateKeys, totalVerseCount, verseOfTheDayReference, verseOfTheDayReferences,
} from "@/lib/quran/meta";

const dataDirectory = path.join(process.cwd(), "node_modules", "quran-json", "dist");

describe("Qur'an reference data", () => {
  it("matches the bundled text's surah list", () => {
    const index = JSON.parse(readFileSync(path.join(dataDirectory, "chapters", "en", "index.json"), "utf8")) as Array<{ id: number; total_verses: number }>;
    expect(index).toHaveLength(114);
    expect(index.map((chapter) => chapter.total_verses)).toEqual([...surahVerseCounts]);
    expect(surahVerseCounts.reduce((sum, count) => sum + count, 0)).toBe(totalVerseCount);
  });

  it("numbers verses across the whole Qur'an for recitation files", () => {
    expect(globalVerseNumber(1, 1)).toBe(1);
    expect(globalVerseNumber(2, 255)).toBe(262);
    expect(globalVerseNumber(114, 6)).toBe(6236);
    expect(recitationUrl(2, 255)).toBe("https://cdn.islamic.network/quran/audio/128/ar.alafasy/262.mp3");
    expect(() => globalVerseNumber(1, 8)).toThrow(RangeError);
  });

  it("parses single verses and short ranges", () => {
    expect(parseVerseRange("2:255")).toEqual({ surah: 2, from: 255, to: 255 });
    expect(parseVerseRange("20:25-28")).toEqual({ surah: 20, from: 25, to: 28 });
    expect(() => parseVerseRange("115:1")).toThrow(RangeError);
    expect(() => parseVerseRange("2:10-3")).toThrow(RangeError);
  });

  it("only curates references that exist", () => {
    for (const reference of verseOfTheDayReferences) {
      const range = parseVerseRange(reference);
      expect(isValidVerse(range.surah, range.to)).toBe(true);
    }
    for (const dua of quranicDuas) expect(() => parseVerseRange(dua.reference)).not.toThrow();
  });

  it("picks the same daily verse and du'a for the same date", () => {
    expect(dayIndex("1970-01-02")).toBe(1);
    expect(verseOfTheDayReference("2026-10-16")).toBe(verseOfTheDayReference("2026-10-16"));
    expect(verseOfTheDayReference("2026-10-16")).not.toBe(verseOfTheDayReference("2026-10-17"));
    expect(duaOfTheDay("2026-10-16")).toEqual(duaOfTheDay("2026-10-16"));
    expect(surroundingDateKeys(new Date("2026-10-16T02:00:00Z"))).toEqual(["2026-10-15", "2026-10-16", "2026-10-17"]);
    expect(localDateKey(new Date("2026-10-15T20:00:00Z"), "Asia/Kolkata")).toBe("2026-10-16");
  });

  it("shows the basmalah header except where the text already includes it or omits it", () => {
    expect(showsBasmalahHeader(1)).toBe(false);
    expect(showsBasmalahHeader(9)).toBe(false);
    expect(showsBasmalahHeader(2)).toBe(true);
  });
});
