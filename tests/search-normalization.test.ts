import { describe, expect, it } from "vitest";
import { fuzzySearchMatches, normalizeSearchText } from "@/lib/search/normalization";

describe("catalog search normalization", () => {
  it("normalizes Arabic diacritics, alef variants, and letter forms", () => {
    expect(normalizeSearchText("أَنْشُودَةٌ" )).toBe("انشوده");
    expect(normalizeSearchText("إِسْلَام" )).toBe("اسلام");
  });

  it("finds close title and transliteration spellings after exact search misses", () => {
    expect(fuzzySearchMatches("nashid", ["A morning nasheed"])).toBe(true);
    expect(fuzzySearchMatches("nasheed", ["nashid"])).toBe(true);
    expect(fuzzySearchMatches("nasheed", ["qamar"])).toBe(false);
  });

  it("matches normalized Arabic without depending on the submitted diacritics", () => {
    expect(fuzzySearchMatches("أَنْشُودَة", ["انشوده جميله"])).toBe(true);
    expect(fuzzySearchMatches("الرحمن", ["الرحمن"])).toBe(true);
  });
});
