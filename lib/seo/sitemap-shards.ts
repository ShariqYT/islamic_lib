import { cacheLife, cacheTag } from "next/cache";
import { connectToDatabase } from "@/lib/db/connect";
import { ArtistModel } from "@/models/artist";
import { AlbumModel } from "@/models/album";
import { TrackModel } from "@/models/track";
import { CreatorProfileModel } from "@/models/creator-profile";
import { PlaylistModel } from "@/models/playlist";
import { sitemapGroups, type SitemapGroup } from "@/lib/seo/site";

/** Conservative upper bounds; stricter visibility joins in the child sitemap can
 * make a final shard empty, but cannot silently omit an eligible item. */
export const SITEMAP_PAGE_SIZE = 5000;
export type ShardedGroup = "artists" | "albums" | "tracks" | "playlists" | "creators";
const sharded: readonly ShardedGroup[] = ["artists", "albums", "tracks", "playlists", "creators"];

export function sitemapShardIds(counts: Record<ShardedGroup, number>): string[] {
  let total = 0;
  return sitemapGroups.flatMap((group) => {
    if (!sharded.includes(group as ShardedGroup)) {
      if (++total > 50000) throw new Error("Sitemap index exceeds the 50,000 sitemap limit");
      return [group];
    }
    const count = counts[group as ShardedGroup];
    if (!Number.isSafeInteger(count) || count < 0) throw new Error("Invalid sitemap count");
    const pages = Math.max(1, Math.ceil(count / SITEMAP_PAGE_SIZE));
    total += pages;
    if (total > 50000) throw new Error("Sitemap index exceeds the 50,000 sitemap limit");
    return Array.from({ length: pages }, (_, i) => i === 0 ? group : `${group}-${i + 1}`);
  });
}

export function parseSitemapShard(id: string): { group: SitemapGroup; page: number } | null {
  if ((sitemapGroups as readonly string[]).includes(id)) return { group: id as SitemapGroup, page: 1 };
  const match = /^(artists|albums|tracks|playlists|creators)-([2-9]|[1-9]\d+)$/.exec(id);
  if (!match) return null;
  const page = Number(match[2]);
  return Number.isSafeInteger(page) && page <= 100000 ? { group: match[1] as SitemapGroup, page } : null;
}

/** Counts only public candidates; cache misses are request-driven, not a job. */
export async function cachedSitemapShardIds(): Promise<string[]> {
  "use cache";
  cacheLife({ stale: 60, revalidate: 240, expire: 300 });
  cacheTag("seo-sitemap", "catalog");
  await connectToDatabase();
  const [artists, albums, tracks, playlists, creators] = await Promise.all([
    ArtistModel.countDocuments({ status: "PUBLISHED" }),
    AlbumModel.countDocuments({ status: "PUBLISHED" }),
    TrackModel.countDocuments({ status: "PUBLISHED" }),
    PlaylistModel.countDocuments({ visibility: "PUBLIC", "tracks.0": { $exists: true }, $or: [{ moderationStatus: "ACTIVE" }, { moderationStatus: { $exists: false } }] }),
    CreatorProfileModel.countDocuments({ status: "VERIFIED" }),
  ]);
  return sitemapShardIds({ artists, albums, tracks, playlists, creators });
}
