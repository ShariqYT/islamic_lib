import { describe, expect, it } from "vitest";
import { clearLyricWordTime, incompleteWordTiming, lyricWordCaptureProgress, undoLyricWordCapture, parseLyricEditorLines, serializeLyricsWithWordTimes, wordTimingError } from "@/lib/lyrics/editor";
import { parseSubmissionLyrics } from "@/lib/lyrics/parse-submission";
import { validateRecording } from "@/app/(site)/admin/catalog/bulk-upload/validation";

const text = "في حب\n\nSecond line\nLast line";
describe("word capture persistence", () => {
  it("undoes the last capture or restores its previous timing without overwriting newer edits", () => {
    const capture = { text, line: 0, word: 1, time: 1800, previous: 1500 };
    const original = [[1000, 1800], [4000, 5000]];
    expect(undoLyricWordCapture(original, capture, text)).toEqual([[1000, 1500], [4000, 5000]]);
    expect(original[0][1]).toBe(1800);
    expect(undoLyricWordCapture(original, { ...capture, previous: undefined }, text)).toEqual([[1000, undefined], [4000, 5000]]);
    expect(undoLyricWordCapture(original, capture, "Changed lyrics")).toBeNull();
    expect(undoLyricWordCapture([[1000, 1900]], capture, text)).toBeNull();
  });
  it("counts only actual manually captured words, including sparse and cleared cues", () => {
    const lines = parseLyricEditorLines(text);
    expect(lyricWordCaptureProgress(lines, [[0, undefined], [], [9000, 10500, 99999]])).toEqual({ captured: 3, total: 6 });
    expect(lyricWordCaptureProgress(lines, [])).toEqual({ captured: 0, total: 6 });
  });
  it("writes complete captures as enhanced LRC and keeps translation alignment", () => {
    const output = serializeLyricsWithWordTimes(text, [], [[1000, 1800], [], [9000, 10500]]);
    expect(output).toBe("[00:01.00]<00:01.00>في <00:01.80>حب\n\nSecond line\n[00:09.00]<00:09.00>Last <00:10.50>line");
    const parsed = parseSubmissionLyrics(output, "one\ntwo\nthree", 20);
    expect(parsed.lines[0].wordStartMs).toEqual([1000, 1800]);
    expect(parsed.lines[2].wordStartMs).toEqual([9000, 10500]);
    expect(parsed.lines.map(line => line.translation)).toEqual(["one", "two", "three"]);
    expect(wordTimingError(text, [], [[1000, 1800], [], [9000, 10500]])).toBe("");
  });
  it("clears only one word and requires it to be recaptured before submission", () => {
    const original = [[1000, 1800], [4000, 5000]];
    const cleared = clearLyricWordTime(original, 0, 1);
    expect(cleared).toEqual([[1000, undefined], [4000, 5000]]);
    expect(original[0][1]).toBe(1800);
    expect(wordTimingError(text, [], cleared)).toContain("Finish capturing");
    expect(clearLyricWordTime(cleared, 0, 1)).toBe(cleared);
  });
  it("never silently saves partial captures", () => {
    expect(incompleteWordTiming(text, [[1000]])).toBe(true);
    expect(wordTimingError(text, [], [[1000]])).toContain("Finish capturing");
    const row = { id: "a", title: "Title", artist: "Artist", language: "English", lyrics: text, lyricWordTimes: [[1000]], translation: "", translationLanguage: "", file: { name: "a.mp3", size: 10000 } };
    expect(validateRecording(row, "", [row]).join(" ")).toContain("Finish capturing");
  });
  it("rejects out-of-order captures and conflicts with entered cues", () => {
    expect(wordTimingError("First second\n[00:04.00]Next", [], [[5000, 6000]])).toContain("playback order");
    expect(wordTimingError("First second", [], [[5000, 4000]])).toContain("playback order");
  });
  it("preserves entered cues and old line captures when no words are captured", () => {
    const value = "[00:01.00]<00:01.00>First <00:02.00>second\nNext";
    expect(serializeLyricsWithWordTimes(value, [undefined, 5000], [])).toBe("[00:01.00] <00:01.00>First <00:02.00>second\n[00:05.00] Next");
  });
  it("does not estimate a following line before the last captured word", () => {
    const lines = parseSubmissionLyrics("[00:01.00]<00:01.00>First <00:08.00>second\nNext line", undefined, 10).lines;
    expect(lines[1].startMs).toBeGreaterThanOrEqual(8000);
    expect(lines[0].wordStartMs).toEqual([1000, 8000]);
  });
});
