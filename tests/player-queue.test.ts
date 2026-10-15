import { describe, expect, it } from "vitest";
import { getNextQueueIndex, getPreviousQueueIndex, reorderItems } from "@/lib/player/queue";

describe("player queue rules", () => {
  it("moves forward and stops at the end unless repeat-all is enabled", () => {
    expect(getNextQueueIndex({ length: 3, currentIndex: 1, shuffle: false, repeat: "off" })).toBe(2);
    expect(getNextQueueIndex({ length: 3, currentIndex: 2, shuffle: false, repeat: "off" })).toBeUndefined();
    expect(getNextQueueIndex({ length: 3, currentIndex: 2, shuffle: false, repeat: "all" })).toBe(0);
    expect(getNextQueueIndex({ length: 3, currentIndex: 1, shuffle: false, repeat: "one" })).toBe(1);
  });

  it("does not select the current item when shuffling a multi-track queue", () => {
    expect(getNextQueueIndex({ length: 4, currentIndex: 1, shuffle: true, repeat: "off", random: () => 0 })).toBe(0);
    expect(getNextQueueIndex({ length: 4, currentIndex: 1, shuffle: true, repeat: "off", random: () => 0.99 })).toBe(3);
  });

  it("wraps previous only with repeat-all and preserves reorder boundaries", () => {
    expect(getPreviousQueueIndex({ length: 2, currentIndex: 0, repeat: "off" })).toBeUndefined();
    expect(getPreviousQueueIndex({ length: 2, currentIndex: 0, repeat: "all" })).toBe(1);
    expect(reorderItems(["a", "b", "c"], 0, 2)).toEqual(["b", "c", "a"]);
    expect(reorderItems(["a", "b"], -1, 1)).toEqual(["a", "b"]);
  });
});
