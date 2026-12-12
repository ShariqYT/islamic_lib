import type { MetadataRoute } from "next";
import { io } from "next/cache";
import { connectToDatabase } from "@/lib/db/connect";
import { AlbumModel } from "@/models/album";
import { ArtistModel } from "@/models/artist";
import { listPublicPlaylists } from "@/lib/library/service";
import { TrackModel } from "@/models/track";
import { CreatorProfileModel } from "@/models/creator-profile";
import { UserModel } from "@/models/user";
import { getSurahIndex } from "@/lib/quran/data";
import { publicPaths, sitemapAlternates, sitemapGroups, type PublicPath, type SitemapGroup } from "@/lib/seo/site";

/**
 * The sitemap is generated per content group rather than as one 40k-row file.
 *
 * `generateSitemaps` turns this into a sitemap index (`/sitemap.xml`) pointing at
 * `/sitemap/<id>.xml`, which is what Google and Bing prefer once a site has more
 * than a few thousand URLs, and it lets each group be regenerated on its own
 * cache interval. Entries advertise the English interface and its default
 * alternate (see `sitemapAlternates`).
 *
 * Next.js 16 + Cache Components: read the docs' "Prerendering with Cache
 * Components" note — a sitemap that calls `new Date()` or an uncached query is
 * generated per request. `io()` (`next/cache`) makes the request-time nature
 * explicit, so the route is reported as `ƒ` in the build output instead of
 * silently re-running the heavy Mongo aggregations at build time.
 */

export const siteGroups = sitemapGroups;

const PAGE_PRIORITY: Partial<Record<PublicPath, number>> = {
  "/": 1,
  "/explore": 0.9,
  "/quran": 0.9,
  "/app": 0.9,
  "/creators": 0.8,
  "/playlists": 0.7,
  "/trending": 0.7,
  "/new-releases": 0.7,
  "/stations": 0.7,
};

export async function generateSitemaps() {
  return siteGroups.map((group) => ({ id: group }));
}

export default async function sitemap(props: { id: Promise<string> }): Promise<MetadataRoute.Sitemap> {
  const group = String(await props.id) as SitemapGroup;
  if (!siteGroups.includes(group)) {
    // An unknown id must 404 rather than quietly fall through to another group.
    throw new Error(`Unknown sitemap group: ${group}`);
  }
  await io();
  // Omit lastmod where no actual content modification timestamp is available.

  if (group === "pages") {
    return publicPaths.map((path) => ({
      url: sitemapBase(path),
      changeFrequency: path === "/" ? ("daily" as const) : ("weekly" as const),
      priority: PAGE_PRIORITY[path] ?? 0.6,
      alternates: sitemapAlternates(path),
    }));
  }

  if (group === "quran") {
    // The Qur'anic text is bundled, so these URLs are known without a query.
    const surahs = await getSurahIndex();
    return surahs.map((surah) => ({
      url: sitemapBase(`/quran/${surah.id}`),
      changeFrequency: "yearly" as const,
      priority: 0.7,
      alternates: sitemapAlternates(`/quran/${surah.id}`),
    }));
  }

  // A temporary database failure must not publish a successful empty sitemap:
  // crawlers could interpret that as all catalogue URLs having been removed.
  await connectToDatabase();

  if (group === "artists") {
    const artists = await ArtistModel.find({ status: "PUBLISHED" }).select("slug updatedAt").sort({ updatedAt: -1 }).limit(5_000).lean();
    return artists.map((artist) => {
      const path = `/artists/${encodeURIComponent(artist.slug)}`;
      return { url: sitemapBase(path), lastModified: artist.updatedAt, changeFrequency: "weekly" as const, priority: 0.7, alternates: sitemapAlternates(path) };
    });
  }

  if (group === "albums") {
    const albums = await AlbumModel.aggregate([
      { $match: { status: "PUBLISHED" } },
      { $lookup: { from: ArtistModel.collection.name, localField: "primaryArtist", foreignField: "_id", as: "artist" } },
      { $unwind: "$artist" },
      { $match: { "artist.status": "PUBLISHED" } },
      { $sort: { updatedAt: -1, _id: 1 } },
      { $limit: 5_000 },
      { $project: { slug: 1, updatedAt: 1 } },
    ]);
    return albums.map((album: { slug: string; updatedAt?: Date }) => {
      const path = `/albums/${encodeURIComponent(album.slug)}`;
      return { url: sitemapBase(path), lastModified: album.updatedAt, changeFrequency: "weekly" as const, priority: 0.7, alternates: sitemapAlternates(path) };
    });
  }

  if (group === "tracks") {
    const tracks = await TrackModel.aggregate([
      { $match: { status: "PUBLISHED" } },
      { $lookup: { from: ArtistModel.collection.name, localField: "primaryArtist", foreignField: "_id", as: "artist" } },
      { $unwind: "$artist" },
      { $match: { "artist.status": "PUBLISHED" } },
      { $lookup: { from: AlbumModel.collection.name, localField: "album", foreignField: "_id", as: "albumDoc" } },
      { $unwind: { path: "$albumDoc", preserveNullAndEmptyArrays: true } },
      { $match: { $or: [{ album: null }, { $and: [{ "albumDoc.status": "PUBLISHED" }, { $expr: { $eq: ["$albumDoc.primaryArtist", "$primaryArtist"] } }] }] } },
      { $sort: { updatedAt: -1, _id: 1 } },
      { $limit: 30_000 },
      { $project: { slug: 1, updatedAt: 1 } },
    ]);
    return tracks.map((track: { slug: string; updatedAt?: Date }) => {
      const path = `/tracks/${encodeURIComponent(track.slug)}`;
      return { url: sitemapBase(path), lastModified: track.updatedAt, changeFrequency: "weekly" as const, priority: 0.8, alternates: sitemapAlternates(path) };
    });
  }

  if (group === "playlists") {
    const playlistPage = await listPublicPlaylists(1, 5_000);
    const playlists = playlistPage?.items ?? [];
    // Keep the playlist directory discoverable even when no public playlists
    // exist yet. Database errors still propagate rather than masking an outage.
    return [
      { url: sitemapBase("/playlists"), changeFrequency: "weekly" as const, priority: 0.7, alternates: sitemapAlternates("/playlists") },
      ...playlists.map((playlist) => {
        const path = `/playlists/${playlist.id}`;
        return { url: sitemapBase(path), lastModified: playlist.updatedAt, changeFrequency: "weekly" as const, priority: 0.5, alternates: sitemapAlternates(path) };
      }),
    ];
  }

  const creators = await CreatorProfileModel.aggregate([
    { $match: { status: "VERIFIED" } },
    { $lookup: { from: UserModel.collection.name, localField: "user", foreignField: "_id", as: "account" } },
    { $unwind: "$account" },
    { $match: { "account.status": "ACTIVE" } },
    { $sort: { updatedAt: -1, _id: 1 } },
    { $limit: 5_000 },
    { $project: { id: { $toString: "$_id" }, updatedAt: 1 } },
  ]);
  return creators.map((creator: { id: string; updatedAt?: Date }) => {
    const path = `/creators/${encodeURIComponent(creator.id)}`;
    return { url: sitemapBase(path), lastModified: creator.updatedAt, changeFrequency: "weekly" as const, priority: 0.6, alternates: sitemapAlternates(path) };
  });
}

/** Absolute URL for a path in the default language, used as the `<loc>`. */
function sitemapBase(path: string): string {
  return sitemapAlternates(path).languages["x-default"];
}
