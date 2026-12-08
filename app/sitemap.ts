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
import { FALLBACK_RELEASE_VERSION } from "@/lib/releases";

/**
 * The sitemap is generated per content group rather than as one 40k-row file.
 *
 * `generateSitemaps` turns this into a sitemap index (`/sitemap.xml`) pointing at
 * `/sitemap/<id>.xml`, which is what Google and Bing prefer once a site has more
 * than a few thousand URLs, and it lets each group be regenerated on its own
 * cache interval. Every entry carries `xhtml:link` alternates for all ten
 * interface languages (see `sitemapAlternates`).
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
  const now = new Date();
  // Static pages and Qur'anic text do not change between deploys, so their
  // lastmod is the current release rather than the request time. A lastmod that
  // moves on every crawl teaches Google to ignore the field entirely.
  const releaseDate = releaseLastModified();

  if (group === "pages") {
    return publicPaths.map((path) => ({
      url: sitemapBase(path),
      lastModified: releaseDate,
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
      lastModified: releaseDate,
      changeFrequency: "yearly" as const,
      priority: 0.7,
      alternates: sitemapAlternates(`/quran/${surah.id}`),
    }));
  }

  // A sitemap answers 200 even when a data source is briefly unavailable: a 5xx
  // is reported by Search Console as "Couldn't fetch" and can drop the whole file
  // from the index, while an empty group simply re-crawls next time.
  const safe = <T,>(work: () => Promise<T>, fallback: T): Promise<T> => work().catch(() => fallback);
  await safe(() => connectToDatabase(), undefined);

  if (group === "artists") {
    const artists = await safe(
      () => ArtistModel.find({ status: "PUBLISHED" }).select("slug updatedAt").sort({ updatedAt: -1 }).limit(5_000).lean(),
      [],
    );
    return artists.map((artist) => {
      const path = `/artists/${encodeURIComponent(artist.slug)}`;
      return { url: sitemapBase(path), lastModified: artist.updatedAt ?? now, changeFrequency: "weekly" as const, priority: 0.7, alternates: sitemapAlternates(path) };
    });
  }

  if (group === "albums") {
    const albums = await safe(() => AlbumModel.aggregate([
      { $match: { status: "PUBLISHED" } },
      { $lookup: { from: ArtistModel.collection.name, localField: "primaryArtist", foreignField: "_id", as: "artist" } },
      { $unwind: "$artist" },
      { $match: { "artist.status": "PUBLISHED" } },
      { $sort: { updatedAt: -1, _id: 1 } },
      { $limit: 5_000 },
      { $project: { slug: 1, updatedAt: 1 } },
    ]), []);
    return albums.map((album: { slug: string; updatedAt?: Date }) => {
      const path = `/albums/${encodeURIComponent(album.slug)}`;
      return { url: sitemapBase(path), lastModified: album.updatedAt ?? now, changeFrequency: "weekly" as const, priority: 0.7, alternates: sitemapAlternates(path) };
    });
  }

  if (group === "tracks") {
    const tracks = await safe(() => TrackModel.aggregate([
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
    ]), []);
    return tracks.map((track: { slug: string; updatedAt?: Date }) => {
      const path = `/tracks/${encodeURIComponent(track.slug)}`;
      return { url: sitemapBase(path), lastModified: track.updatedAt ?? now, changeFrequency: "weekly" as const, priority: 0.8, alternates: sitemapAlternates(path) };
    });
  }

  if (group === "playlists") {
    const playlistPage = await safe(() => listPublicPlaylists(1, 5_000), null);
    const playlists = playlistPage?.items ?? [];
    return playlists.map((playlist) => {
      const path = `/playlists/${playlist.id}`;
      return { url: sitemapBase(path), lastModified: playlist.updatedAt ?? now, changeFrequency: "weekly" as const, priority: 0.5, alternates: sitemapAlternates(path) };
    });
  }

  const creators = await safe(() => CreatorProfileModel.aggregate([
    { $match: { status: "VERIFIED" } },
    { $lookup: { from: UserModel.collection.name, localField: "user", foreignField: "_id", as: "account" } },
    { $unwind: "$account" },
    { $match: { "account.status": "ACTIVE" } },
    { $sort: { updatedAt: -1, _id: 1 } },
    { $limit: 5_000 },
    { $project: { id: { $toString: "$_id" }, updatedAt: 1 } },
  ]), []);
  return creators.map((creator: { id: string; updatedAt?: Date }) => {
    const path = `/creators/${encodeURIComponent(creator.id)}`;
    return { url: sitemapBase(path), lastModified: creator.updatedAt ?? now, changeFrequency: "weekly" as const, priority: 0.6, alternates: sitemapAlternates(path) };
  });
}

/**
 * A stable timestamp for content that only changes when the app is redeployed.
 * Derived from the release version so it advances per release, not per request.
 */
function releaseLastModified(): Date {
  const [major = 0, minor = 0, patch = 0] = FALLBACK_RELEASE_VERSION.split(".").map(Number);
  return new Date(Date.UTC(2025 + Math.floor(major / 10), minor % 12, Math.max(1, patch)));
}

/** Absolute URL for a path in the default language, used as the `<loc>`. */
function sitemapBase(path: string): string {
  return sitemapAlternates(path).languages["x-default"];
}
