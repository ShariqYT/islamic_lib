import { describe, expect, it } from "vitest";
import {
  createPlaylistSchema,
  favoriteAlbumSchema,
  followArtistSchema,
  historyPageSchema,
  isExactPlaylistOrder,
  notificationReadSchema,
  playlistTrackOrderSchema,
  publicPlaylistSearchSchema,
  updatePlaylistSchema,
} from "@/lib/validation/library";

const first = "64b000000000000000000001";
const second = "64b000000000000000000002";

describe("library validation", () => {
  it("normalizes bounded listening-history searches", () => {
    expect(historyPageSchema.parse({ page: "2", q: "  Nasheed  " })).toEqual({ page: 2, limit: 24, q: "Nasheed" });
    expect(historyPageSchema.safeParse({ q: "x".repeat(121) }).success).toBe(false);
  });

  it("normalizes and bounds public playlist searches", () => {
    expect(publicPlaylistSearchSchema.parse({ page: "2", q: "  evening  " })).toEqual({ page: 2, limit: 24, q: "evening" });
    expect(publicPlaylistSearchSchema.parse({ q: "   " }).q).toBeUndefined();
    expect(publicPlaylistSearchSchema.safeParse({ q: "x".repeat(121) }).success).toBe(false);
  });

  it("requires exactly one notification read target", () => {
    expect(notificationReadSchema.parse({ notificationId: first })).toEqual({ notificationId: first });
    expect(notificationReadSchema.parse({ all: true })).toEqual({ all: true });
    expect(notificationReadSchema.safeParse({}).success).toBe(false);
    expect(notificationReadSchema.safeParse({ all: true, notificationId: first }).success).toBe(false);
  });

  it("defaults new playlists to private visibility", () => {
    expect(createPlaylistSchema.parse({ title: "  Quiet evening  " })).toEqual({
      title: "Quiet evening",
      visibility: "PRIVATE",
    });
  });

  it("validates album saves and artist follows", () => {
    expect(favoriteAlbumSchema.parse({ albumId: first })).toEqual({ albumId: first });
    expect(followArtistSchema.parse({ artistId: second })).toEqual({ artistId: second });
    expect(favoriteAlbumSchema.safeParse({ albumId: "not-an-id" }).success).toBe(false);
    expect(followArtistSchema.safeParse({ artistId: "not-an-id" }).success).toBe(false);
  });

  it("rejects empty playlist updates", () => {
    expect(updatePlaylistSchema.safeParse({}).success).toBe(false);
    expect(updatePlaylistSchema.parse({ visibility: "UNLISTED" })).toEqual({ visibility: "UNLISTED" });
  });

  it("rejects duplicate ids in a reorder request", () => {
    expect(playlistTrackOrderSchema.safeParse({ trackIds: [first, first] }).success).toBe(false);
  });

  it("accepts only an exact permutation of the existing tracks", () => {
    expect(isExactPlaylistOrder([first, second], [second.toUpperCase(), first])).toBe(true);
    expect(isExactPlaylistOrder([first, second], [first])).toBe(false);
    expect(isExactPlaylistOrder([first, second], [first, "64b000000000000000000003"])).toBe(false);
  });
});
