import { describe, expect, it } from "vitest";
import { maxOfflineLibraryBytes, maxOfflineTrackBytes, offlineSaveError } from "@/lib/player/offline-policy";

describe("offline storage limits", () => {
  it("accepts a track at the per-track and library limits", () => {
    expect(offlineSaveError(maxOfflineTrackBytes, maxOfflineLibraryBytes - maxOfflineTrackBytes)).toBeNull();
  });

  it("rejects oversized tracks and totals", () => {
    expect(offlineSaveError(maxOfflineTrackBytes + 1, 0)).toMatch(/100 MB/);
    expect(offlineSaveError(1, maxOfflineLibraryBytes)).toMatch(/500 MB/);
  });

  it("rejects invalid byte counts", () => {
    expect(offlineSaveError(0, 0)).toMatch(/invalid file size/i);
    expect(offlineSaveError(1024, -1)).toMatch(/could not be checked/i);
  });
});
