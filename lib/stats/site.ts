import "server-only";
import { cacheLife } from "next/cache";
import { connectToDatabase } from "@/lib/db/connect";
import { countPublicRecordings } from "@/lib/catalog/service";
import { ArtistModel } from "@/models/artist";
import { AlbumModel } from "@/models/album";
import { PlaylistModel } from "@/models/playlist";
import { UserModel } from "@/models/user";
import { ListeningHistoryModel } from "@/models/listening-history";
import { WebsiteVisitorModel } from "@/models/website-visitor";
import { getDownloadTotals } from "./downloads";

/** Public aggregate counts only; failures propagate so unavailable values are never fabricated. */
export async function getWebsiteStats() {
  "use cache";
  cacheLife({ stale: 60, revalidate: 300, expire: 600 });
  await connectToDatabase();
  const [recordings, artists, albums, playlists, users, visitors, listening, downloads] = await Promise.all([
    countPublicRecordings(), ArtistModel.countDocuments({ status: "PUBLISHED" }),
    AlbumModel.aggregate<{ count: number }>([
      { $match: { status: "PUBLISHED" } },
      { $lookup: { from: ArtistModel.collection.name, localField: "primaryArtist", foreignField: "_id", as: "artist" } },
      { $match: { "artist.status": "PUBLISHED" } },
      { $count: "count" },
    ]).then((rows) => rows[0]?.count ?? 0), PlaylistModel.countDocuments({ visibility: "PUBLIC", $or: [{ moderationStatus: "ACTIVE" }, { moderationStatus: { $exists: false } }] }),
    UserModel.countDocuments({ status: "ACTIVE" }), WebsiteVisitorModel.countDocuments(),
    ListeningHistoryModel.aggregate<{ plays: number; seconds: number }>([
      { $match: { $or: [{ secondsPlayed: { $gte: 30 } }, { completed: true }] } },
      { $group: { _id: null, plays: { $sum: 1 }, seconds: { $sum: "$secondsPlayed" } } },
    ]), getDownloadTotals(),
  ]);
  return { recordings, artists, albums, playlists, users, visitors, plays: listening[0]?.plays ?? 0, hours: (listening[0]?.seconds ?? 0) / 3600, downloads };
}
