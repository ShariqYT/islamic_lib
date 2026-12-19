import { beforeEach, describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ tracks: 10001, pipeline: vi.fn(), playlists: vi.fn(), connect: vi.fn(async () => {}) }));
vi.mock("next/cache", () => ({ io: async () => {}, cacheLife: () => {}, cacheTag: () => {} }));
vi.mock("@/lib/db/connect", () => ({ connectToDatabase: mocks.connect }));
vi.mock("@/models/artist", () => ({ ArtistModel: { countDocuments: async () => 1, collection: { name: "artists" } } }));
vi.mock("@/models/album", () => ({ AlbumModel: { countDocuments: async () => 1, collection: { name: "albums" } } }));
vi.mock("@/models/track", () => ({ TrackModel: { countDocuments: async () => mocks.tracks, aggregate: mocks.pipeline, collection: { name: "tracks" } } }));
vi.mock("@/models/playlist", () => ({ PlaylistModel: { countDocuments: async () => 5001 } }));
vi.mock("@/models/creator-profile", () => ({ CreatorProfileModel: { countDocuments: async () => 1, collection: { name: "creators" } } }));
vi.mock("@/models/user", () => ({ UserModel: { collection: { name: "users" } } }));
vi.mock("@/lib/quran/data", () => ({ getSurahIndex: async () => [] }));
vi.mock("@/lib/library/service", () => ({ listPublicPlaylists: mocks.playlists }));
import sitemap, { generateSitemaps } from "@/app/sitemap";
import { sitemapShardIds } from "@/lib/seo/sitemap-shards";
import { GET as sitemapIndex } from "@/app/sitemap-index.xml/route";

beforeEach(() => { mocks.connect.mockReset().mockResolvedValue(undefined); mocks.pipeline.mockReset().mockResolvedValue([{ slug: "track-3" }]); mocks.playlists.mockReset().mockResolvedValue({ items: [] }); mocks.tracks = 10001; });
describe("sitemap shards", () => {
  it("enforces the total sitemap-index limit across groups", () => {
    expect(() => sitemapShardIds({ artists: 125000000, albums: 125000000, tracks: 0, playlists: 0, creators: 0 })).toThrow("50,000");
  });
  it("advertises large catalog shards in the Next handler and sitemap index", async () => {
    const ids = (await generateSitemaps()).map((entry) => entry.id);
    expect(ids).toEqual(expect.arrayContaining(["tracks", "tracks-2", "tracks-3", "playlists-2"]));
    const response = await sitemapIndex(); const xml = await response.text();
    expect(xml).toContain("/sitemap/tracks-3.xml");
    expect(xml).toContain("/sitemap/playlists-2.xml");
  });
  it("uses deterministic shard offsets and rejects out-of-range IDs", async () => {
    const result = await sitemap({ id: Promise.resolve("tracks-3") });
    expect(result[0].url).toContain("/tracks/track-3");
    expect(mocks.pipeline).toHaveBeenCalledWith(expect.arrayContaining([{ $sort: { _id: 1 } }, { $skip: 10000 }, { $limit: 5000 }]));
    await sitemap({ id: Promise.resolve("playlists-2") });
    expect(mocks.playlists).toHaveBeenCalledWith(2, 5000);
    await expect(sitemap({ id: Promise.resolve("tracks-99") })).rejects.toThrow("Unknown sitemap group");
  });
  it("does not return a successful incomplete index if the database is unavailable", async () => {
    mocks.connect.mockRejectedValue(new Error("offline"));
    const response = await sitemapIndex();
    expect(response.status).toBe(503);
    expect(response.headers.get("cache-control")).toBe("no-store");
    await expect(generateSitemaps()).rejects.toThrow("offline");
  });
});
