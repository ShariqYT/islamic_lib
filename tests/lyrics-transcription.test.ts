import { describe, expect, it } from "vitest";
import { serializeTimedLyrics, transcriptionLanguageFor, transcriptToTimedLines } from "@/lib/lyrics/transcript-format";
import { parseSubmissionLyrics } from "@/lib/lyrics/parse-submission";
import { pageWindow } from "@/lib/ui/page-window";

describe("automatic lyrics from a word-timed transcript", () => {
  const transcript = {
    language: "arabic",
    segments: [
      { start: 9.0, end: 13.2, text: " طلع البدر علينا" },
      { start: 16.5, end: 20.1, text: " من ثنيات الوداع" },
    ],
    words: [
      { word: " طلع", start: 9.0, end: 9.8 },
      { word: " البدر", start: 9.9, end: 10.9 },
      { word: " علينا", start: 11.2, end: 13.2 },
      { word: " من", start: 16.5, end: 16.9 },
      { word: " ثنيات", start: 17.0, end: 18.2 },
      { word: " الوداع", start: 18.4, end: 20.1 },
    ],
  };

  it("groups words into lines along segment boundaries with per-word timing", () => {
    const lines = transcriptToTimedLines(transcript);
    expect(lines).toEqual([
      { startMs: 9_000, text: "طلع البدر علينا", wordStartMs: [9_000, 9_900, 11_200] },
      { startMs: 16_500, text: "من ثنيات الوداع", wordStartMs: [16_500, 17_000, 18_400] },
    ]);
  });

  it("serialises to the editor format that the publisher parses back into synced lines", () => {
    const text = serializeTimedLyrics(transcriptToTimedLines(transcript));
    expect(text.split("\n")[0]).toBe("[0:09.000] <0:09.000>طلع <0:09.900>البدر <0:11.200>علينا");
    const parsed = parseSubmissionLyrics(text, undefined, 240);
    expect(parsed.lines).toHaveLength(2);
    expect(parsed.lines[1]).toMatchObject({ startMs: 16_500, text: "من ثنيات الوداع", wordStartMs: [16_500, 17_000, 18_400] });
  });

  it("splits long phrases and pauses without segments", () => {
    const words = Array.from({ length: 12 }, (_, index) => ({ word: `w${index}`, start: index * 0.5, end: index * 0.5 + 0.4 }));
    words[6] = { word: "w6", start: 10, end: 10.4 };
    const lines = transcriptToTimedLines({ words: words.sort((a, b) => a.start - b.start) });
    expect(lines.length).toBeGreaterThan(1);
    expect(lines.every((line) => line.text.split(" ").length <= 9)).toBe(true);
  });

  it("falls back to segments or plain sentences", () => {
    expect(transcriptToTimedLines({ segments: [{ start: 1.5, text: "Hello there" }] })).toEqual([{ startMs: 1_500, text: "Hello there" }]);
    expect(serializeTimedLyrics(transcriptToTimedLines({ text: "One line. Another line!" }))).toBe("One line.\nAnother line!");
  });

  it("passes language hints for catalog languages only", () => {
    expect(transcriptionLanguageFor("Urdu")).toBe("ur");
    expect(transcriptionLanguageFor("Other")).toBeUndefined();
  });
});

describe("numbered pagination window", () => {
  it("shows every page when there are only a few", () => {
    expect(pageWindow(2, 5)).toEqual([1, 2, 3, 4, 5]);
  });

  it("collapses distant pages into gaps around the current page", () => {
    expect(pageWindow(10, 20)).toEqual([1, "gap", 9, 10, 11, "gap", 20]);
    expect(pageWindow(1, 20)).toEqual([1, 2, "gap", 20]);
    expect(pageWindow(20, 20)).toEqual([1, "gap", 19, 20]);
    expect(pageWindow(3, 20)).toEqual([1, 2, 3, 4, "gap", 20]);
  });

  it("clamps out-of-range pages", () => {
    expect(pageWindow(99, 3)).toEqual([1, 2, 3]);
    expect(pageWindow(0, 0)).toEqual([1]);
  });
});
