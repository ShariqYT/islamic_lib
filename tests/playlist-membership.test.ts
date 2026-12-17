import { describe, expect, it } from "vitest";
import { playlistContainsTrack } from "@/lib/library/playlist-membership";

describe("playlist membership", () => {
  it("checks track identifiers case-insensitively", () => {
    const tracks = [{ track: { toString: () => "507f1f77bcf86cd799439011" } }];
    expect(playlistContainsTrack(tracks, "507F1F77BCF86CD799439011")).toBe(true);
    expect(playlistContainsTrack(tracks, "507f1f77bcf86cd799439012")).toBe(false);
    expect(playlistContainsTrack([], "507f1f77bcf86cd799439011")).toBe(false);
  });
});
