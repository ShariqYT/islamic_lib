import { describe, it, expect } from "vitest";
import { centeredLyricScroll, isDismissSwipe } from "@/lib/player/lyrics-scroll";
import { interfaceText, replaceInterfaceStrings, validTranslations, translationBatches, lyricsText } from "@/lib/translation/shared";
import { en } from "@/lib/i18n/dictionaries/en";
describe("mobile lyrics and translation invariants", () => {
  it("follows a later line relative to the scroller, never its positioned parent", () => {
    expect(centeredLyricScroll({ top: 200, height: 300, scrollTop: 500, scrollHeight: 2000 }, { top: 500, height: 60 })).toBe(680);
    expect(centeredLyricScroll({ top: 200, height: 300, scrollTop: 0, scrollHeight: 2000 }, { top: 210, height: 60 })).toBe(0);
  });
  it("clamps scroll at the bottom and short content", () => {
    expect(centeredLyricScroll({ top: 0, height: 300, scrollTop: 500, scrollHeight: 1000 }, { top: 600, height: 100 })).toBe(700);
    expect(centeredLyricScroll({ top: 0, height: 300, scrollTop: 0, scrollHeight: 100 }, { top: 10, height: 20 })).toBe(0);
  });
  it("requires a deliberate downward swipe, not taps, horizontal gestures or upward movement", () => {
    expect(isDismissSwipe(10, 70)).toBe(true);
    for (const [dx, dy] of [[0, 10], [80, 60], [0, -100]]) expect(isDismissSwipe(dx, dy)).toBe(false);
  });
  it("round trips the complete UI dictionary without touching keys", () => {
    expect(replaceInterfaceStrings(interfaceText)).toEqual(en);
    expect(translationBatches(interfaceText).flat()).toEqual(interfaceText);
  });
  it("preserves line count, order and placeholders in generated output", () => {
    expect(validTranslations(["Play {title}", "Hello"], ["{title} बजाएं", "नमस्ते"])).toBe(true);
    expect(validTranslations(["Play {title}"], ["बजाएं"])).toBe(false);
    expect(validTranslations(["One", "Two"], ["एक"])).toBe(false);
    expect(validTranslations(["One"], [null])).toBe(false);
    expect(lyricsText({ lines: [{ text: "one" }, { text: "two" }], unsyncedText: "three" })).toEqual(["one", "two", "three"]);
  });
});
