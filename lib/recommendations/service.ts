import "server-only";
import { Types } from "mongoose";
import { connectToDatabase } from "@/lib/db/connect";
import { listPublishedTracks, listTrendingTracks } from "@/lib/catalog/service";
import { AlbumModel } from "@/models/album";
import { ArtistModel } from "@/models/artist";
import { FavoriteModel } from "@/models/favorite";
import { FollowModel } from "@/models/follow";
import { ListeningHistoryModel } from "@/models/listening-history";
import { TrackModel } from "@/models/track";
import { rankRecommendations, type RecommendationSeed } from "@/lib/recommendations/ranking";

const PERSONAL_HISTORY_DAYS = 180;
const PERSONAL_SIGNAL_LIMIT = 100;
const PERSONAL_LISTEN_EVENT_LIMIT = 500;

export async function getRecommendations(userId: string, limit = 24) {
  await connectToDatabase();
  const user = new Types.ObjectId(userId);
  const since = new Date(Date.now() - PERSONAL_HISTORY_DAYS * 24 * 60 * 60 * 1000);
  const [recentPlays, favorites, follows, trending, recentCatalog] = await Promise.all([
    ListeningHistoryModel.aggregate([
      { $match: { user, playedAt: { $gte: since }, $or: [{ secondsPlayed: { $gte: 30 } }, { completed: true }] } },
      { $sort: { playedAt: -1, _id: -1 } },
      { $limit: PERSONAL_LISTEN_EVENT_LIMIT },
      { $group: { _id: "$track", plays: { $sum: 1 }, lastListenedAt: { $max: "$playedAt" } } },
      { $sort: { lastListenedAt: -1, _id: 1 } },
      { $limit: PERSONAL_SIGNAL_LIMIT },
    ]),
    FavoriteModel.find({ user }).select("track").sort({ createdAt: -1, _id: -1 }).limit(PERSONAL_SIGNAL_LIMIT).lean(),
    FollowModel.aggregate([
      { $match: { user } },
      { $sort: { createdAt: -1, _id: -1 } },
      { $limit: PERSONAL_SIGNAL_LIMIT },
      { $lookup: { from: ArtistModel.collection.name, localField: "artist", foreignField: "_id", as: "artistRecord" } },
      { $unwind: "$artistRecord" },
      { $match: { "artistRecord.status": "PUBLISHED" } },
      { $project: { _id: 0, artistSlug: "$artistRecord.slug" } },
    ]),
    listTrendingTracks(40, 30),
    listPublishedTracks(PERSONAL_SIGNAL_LIMIT),
  ]);

  const recentIds = recentPlays.map((entry: { _id: Types.ObjectId }) => entry._id);
  const favoriteIds = favorites.map((entry) => entry.track);
  const followedArtistSlugs = follows.map((entry: { artistSlug: string }) => entry.artistSlug);
  const allSeedIds = [...new Map([...recentIds, ...favoriteIds].map((id) => [id.toString(), id])).values()];
  const seedRows = allSeedIds.length ? await TrackModel.aggregate([
    { $match: { _id: { $in: allSeedIds }, status: "PUBLISHED" } },
    { $lookup: { from: ArtistModel.collection.name, localField: "primaryArtist", foreignField: "_id", as: "artist" } },
    { $unwind: "$artist" },
    { $match: { "artist.status": "PUBLISHED" } },
    { $set: { albumId: "$album" } },
    { $lookup: { from: AlbumModel.collection.name, localField: "albumId", foreignField: "_id", as: "album" } },
    { $unwind: { path: "$album", preserveNullAndEmptyArrays: true } },
    { $match: { $or: [{ albumId: null }, { $and: [{ "album.status": "PUBLISHED" }, { $expr: { $eq: ["$album.primaryArtist", "$primaryArtist"] } }] }] } },
    { $project: { _id: 1, artistSlug: "$artist.slug", language: 1 } },
  ]) : [];

  const playCounts = new Map<string, number>(recentPlays.map((entry: { _id: Types.ObjectId; plays: number }) => [entry._id.toString(), entry.plays]));
  const favoriteSet = new Set(favoriteIds.map((id) => id.toString()));
  const seeds: RecommendationSeed[] = seedRows.map((row: { _id: Types.ObjectId; artistSlug: string; language: string }) => ({
    artistSlug: row.artistSlug,
    language: row.language,
    plays: playCounts.get(row._id.toString()) ?? 0,
    favorited: favoriteSet.has(row._id.toString()),
  }));

  const candidates = new Map(recentCatalog.map((track) => [track.id, track]));
  for (const track of trending) candidates.set(track.id, track);
  const trendingIds = trending.map((track) => track.id);
  const recentTrackIds = recentPlays.map((entry: { _id: Types.ObjectId }) => entry._id.toString());
  const favoriteTrackIds = favoriteIds.map((id) => id.toString());

  return rankRecommendations({
    candidates: [...candidates.values()],
    trendingIds,
    listenedTrackIds: recentTrackIds,
    favoriteTrackIds,
    followedArtistIds: followedArtistSlugs,
    seeds,
    limit: Math.max(1, Math.min(24, limit)),
  }).map(({ track, reason }) => ({ track, reason }));
}
