import { beforeEach, describe, expect, it, vi } from "vitest";
import { TrackModel } from "@/models/track";
import { ArtistModel } from "@/models/artist";
import { AlbumModel } from "@/models/album";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/db/connect", () => ({ connectToDatabase: vi.fn() }));

import { getPublishedTrackArtworkBySlug } from "@/lib/catalog/service";

describe("published track artwork lookup", () => {
  beforeEach(() => vi.restoreAllMocks());

  it("fetches artwork and checks publication in one aggregation", async () => {
    const aggregate = vi.spyOn(TrackModel, "aggregate").mockResolvedValue([{ artworkObjectKey: "art/test.png" }] as never);
    expect(await getPublishedTrackArtworkBySlug("recording")).toEqual({ artworkObjectKey: "art/test.png" });
    expect(aggregate).toHaveBeenCalledTimes(1);
    const pipeline = aggregate.mock.calls[0][0]!;
    expect(pipeline).toEqual(expect.arrayContaining([
      expect.objectContaining({ $match: expect.objectContaining({ status: "PUBLISHED", artworkObjectKey: { $exists: true, $nin: [null, ""] } }) }),
      expect.objectContaining({ $lookup: expect.objectContaining({ from: ArtistModel.collection.name }) }),
      expect.objectContaining({ $match: { "artist.status": "PUBLISHED" } }),
      expect.objectContaining({ $lookup: expect.objectContaining({ from: AlbumModel.collection.name }) }),
      expect.objectContaining({ $match: { $or: [
        { album: null },
        { $and: [{ "artworkAlbum.status": "PUBLISHED" }, { $expr: { $eq: ["$artworkAlbum.primaryArtist", "$primaryArtist"] } }] },
      ] } }),
      { $project: { _id: 0, artworkObjectKey: 1 } },
    ]));
  });

  it("returns no artwork when the visibility-filtered lookup is empty", async () => {
    vi.spyOn(TrackModel, "aggregate").mockResolvedValue([] as never);
    expect(await getPublishedTrackArtworkBySlug("missing-or-hidden")).toBeNull();
  });
});
