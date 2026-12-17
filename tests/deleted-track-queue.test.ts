import { describe, expect, it } from "vitest";
import { removeDeletedTrackFromQueue } from "@/lib/player/remove-deleted-track";

describe("removing deleted tracks from saved queues", () => {
  it("preserves the current track when a previous entry is removed", () => {
    expect(removeDeletedTrackFromQueue(["a", "b", "c"], 2, "a")).toEqual({ tracks: ["b", "c"], currentIndex: 1, currentRemoved: false });
  });
  it("resets position when the current item is removed and handles duplicates", () => {
    expect(removeDeletedTrackFromQueue(["a", "b", "a", "c"], 2, "a")).toEqual({ tracks: ["b", "c"], currentIndex: 1, currentRemoved: true });
  });
  it("handles an empty queue and a removed last item", () => {
    expect(removeDeletedTrackFromQueue(["a"], 0, "a")).toEqual({ tracks: [], currentIndex: 0, currentRemoved: true });
    expect(removeDeletedTrackFromQueue(["a", "b"], 1, "b")).toEqual({ tracks: ["a"], currentIndex: 0, currentRemoved: true });
  });
});
