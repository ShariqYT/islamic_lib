import { describe, expect, it } from "vitest";
import { parseSubmissionLyrics } from "@/lib/lyrics/parse-submission";

describe("enhanced LRC word cues", () => {
  it("stores word-level timestamps for original lyrics and a translated line", () => {
    const result = parseSubmissionLyrics(
      "[00:12.00]<00:12.00>Peace <00:12.42>be <00:12.65>upon <00:12.88>you",
      "[00:12.00]<00:12.00>Urdu <00:12.50>translation",
    );

    expect(result.lines).toEqual([{
      startMs: 12_000,
      text: "Peace be upon you",
      wordStartMs: [12_000, 12_420, 12_650, 12_880],
      translation: "Urdu translation",
      translationWordStartMs: [12_000, 12_500],
    }]);
  });

  it("keeps ordinary line-timed lyrics compatible without word cues", () => {
    const result = parseSubmissionLyrics("[00:12.00]Peace be upon you\n[00:14.00]Another line");

    expect(result.lines).toEqual([
      { startMs: 12_000, text: "Peace be upon you" },
      { startMs: 14_000, text: "Another line" },
    ]);
  });

  it("ignores incomplete word timing markers and preserves readable lyrics", () => {
    const result = parseSubmissionLyrics("[00:12.00]<00:12.00>Peace be <00:12.65>upon you");

    expect(result.lines).toEqual([{ startMs: 12_000, text: "Peace be upon you" }]);
  });
});
