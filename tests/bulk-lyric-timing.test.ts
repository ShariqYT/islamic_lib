import { describe, expect, it } from "vitest";
import { lyricTimestampOrderError, parseLyricEditorLines, serializeLyricsWithLineTimes, wordTimingError } from "@/lib/lyrics/editor";
import { parseSubmissionLyrics } from "@/lib/lyrics/parse-submission";

describe("bulk lyric timing and translation", () => {
  it("rejects captured line starts that go backwards, including conflicts with existing word cues", () => {
    expect(wordTimingError("First\nSecond", [5000, 2000], [])).toContain("playback order");
    expect(lyricTimestampOrderError("[00:01.00]<00:01.00>First <00:04.00>line\nSecond", [undefined, 3000], [])).toContain("playback order");
    expect(wordTimingError("First\nSecond", [1000, 5000], [])).toBe("");
  });
  it("preserves line order and applies captured line starts to the submitted lyrics", () => {
    const lyrics = "First line\n\nSecond line";
    const serialized = serializeLyricsWithLineTimes(lyrics, [2500, 9100]);
    expect(serialized).toBe("[00:02.50] First line\n\n[00:09.10] Second line");
    const result = parseSubmissionLyrics(serialized, "Translation one\nTranslation two", 30);
    expect(result.lines.map(line => [line.startMs, line.text, line.translation])).toEqual([[2500, "First line", "Translation one"], [9100, "Second line", "Translation two"]]);
    expect(result.unsyncedTranslation).toBeUndefined();
  });
  it("keeps mismatched translations unsynchronized instead of assigning them to the wrong lines", () => {
    const result = parseSubmissionLyrics("First\nSecond", "Only one translation", 20);
    expect(result.lines.every(line => !line.translation)).toBe(true);
    expect(result.unsyncedTranslation).toBe("Only one translation");
  });
  it("keeps existing timestamps and allows uncaptured lines to be estimated", () => {
    expect(parseLyricEditorLines("[00:02.50] First\nSecond")).toEqual([{ text: "First", startMs: 2500 }, { text: "Second", startMs: undefined }]);
    expect(serializeLyricsWithLineTimes("[00:02.50] First\nSecond", [])).toBe("[00:02.50] First\nSecond");
    const result = parseSubmissionLyrics("First\nSecond", undefined, 20);
    expect(result.lines).toHaveLength(2);
    expect(result.lines[1].startMs).toBeGreaterThan(result.lines[0].startMs);
  });
});
