import { describe, expect, it } from "vitest";
import { buildWordStartTimes, getCurrentWordIndex } from "@/lib/lyrics/word-timing";

describe("live lyric word timing", () => {
  it("uses valid explicit word cues", () => {
    expect(buildWordStartTimes({ startMs: 10_000, endMs: 12_000, wordCount: 3, explicitStartMs: [10_000, 10_450, 11_200] }))
      .toEqual([10_000, 10_450, 11_200]);
  });

  it("estimates word starts across the line interval when no word cues are supplied", () => {
    expect(buildWordStartTimes({ startMs: 10_000, endMs: 12_000, wordCount: 4 }))
      .toEqual([10_000, 10_500, 11_000, 11_500]);
  });

  it("keeps a word outlined until its cue time", () => {
    const cues = [10_000, 10_450, 11_200];
    expect(getCurrentWordIndex(cues, 10_449)).toBe(0);
    expect(getCurrentWordIndex(cues, 10_450)).toBe(1);
    expect(getCurrentWordIndex(cues, 9_999)).toBe(-1);
  });

  it("ignores malformed explicit cues and estimates instead", () => {
    expect(buildWordStartTimes({ startMs: 10_000, endMs: 12_000, wordCount: 2, explicitStartMs: [10_500] }))
      .toEqual([10_000, 11_000]);
  });
});
