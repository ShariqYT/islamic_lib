import { describe, expect, it } from "vitest";
import { canStreamPublishedTrack } from "@/lib/catalog/visibility";

describe("public audio access", () => {
  const access = (trackStatus: string, artistStatus: string | null, albumStatus: string | null, albumRequired = true) =>
    canStreamPublishedTrack({ trackStatus, artistStatus, albumRequired, albumStatus });

  it("requires a published track and artist", () => {
    expect(access("PUBLISHED", "PUBLISHED", "PUBLISHED")).toBe(true);
    expect(access("DRAFT", "PUBLISHED", "PUBLISHED")).toBe(false);
    expect(access("PUBLISHED", "HIDDEN", "PUBLISHED")).toBe(false);
    expect(access("PUBLISHED", null, "PUBLISHED")).toBe(false);
  });

  it("requires a linked album to remain published but allows album-less tracks", () => {
    expect(access("PUBLISHED", "PUBLISHED", "HIDDEN")).toBe(false);
    expect(access("PUBLISHED", "PUBLISHED", null)).toBe(false);
    expect(access("PUBLISHED", "PUBLISHED", null, false)).toBe(true);
  });
});
