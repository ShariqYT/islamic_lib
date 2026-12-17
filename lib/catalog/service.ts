import { slugCandidates } from "@/lib/catalog/slug";
import "server-only";
import { Types, type PipelineStage } from "mongoose";
import { connectToDatabase } from "@/lib/db/connect";
import { TrackModel } from "@/models/track";
import { ArtistModel } from "@/models/artist";
import { AlbumModel } from "@/models/album";
import { LyricModel } from "@/models/lyric";
import { parseSubmissionLyrics } from "@/lib/lyrics/parse-submission";
import { canStreamPublishedTrack } from "@/lib/catalog/visibility";
import { ListeningHistoryModel } from "@/models/listening-history";
import type { PlayerTrack } from "@/lib/player/types";
import { escapeRegex, type CatalogSearch } from "@/lib/validation/catalog";
import { fuzzySearchMatches } from "@/lib/search/normalization";
import { moodValues, normalizeMoods, type Instrumentation, type Mood } from "@/lib/catalog/sound";
import { recordingTypeValues, type RecordingType } from "@/lib/catalog/recording-type";

export async function searchPublishedTracks(query: CatalogSearch) {
  await connectToDatabase();
  const trackFilter = {
    status: "PUBLISHED" as const,
    ...(query.language ? { language: query.language } : {}),
    ...(query.recordingType ? { $expr: { $eq: [{ $ifNull: ["$recordingType", "NASHEED"] }, query.recordingType] } } : {}),
    ...(query.instrumentation ? { instrumentation: query.instrumentation } : {}),
    ...(query.mood ? { moods: query.mood } : {}),
    ...(query.releaseFrom || query.releaseTo ? {
      releaseDate: {
        ...(query.releaseFrom ? { $gte: new Date(`${query.releaseFrom}T00:00:00.000Z`) } : {}),
        ...(query.releaseTo ? { $lte: new Date(`${query.releaseTo}T23:59:59.999Z`) } : {}),
      },
    } : {}),
  };
  const conditions: Record<string, unknown>[] = [];
  const catalogConditions: Record<string, unknown>[] = [];
  const lyricsSearch = query.lyrics ? new RegExp(escapeRegex(query.lyrics), "i") : undefined;
  if (query.q) {
    const expression = new RegExp(escapeRegex(query.q), "i");
    conditions.push({ $or: [
      { title: expression },
      { transliteration: expression },
      { "artist.name": expression },
      { "artist.aliases": expression },
      { "album.title": expression },
    ] });
  }
  if (query.lyrics) conditions.push({ "matchingLyrics.0": { $exists: true } });
  if (query.artist) {
    const expression = new RegExp(escapeRegex(query.artist), "i");
    const condition = { $or: [{ "artist.name": expression }, { "artist.aliases": expression }] };
    conditions.push(condition);
    catalogConditions.push(condition);
  }
  if (query.album) {
    const condition = { "album.title": new RegExp(escapeRegex(query.album), "i") };
    conditions.push(condition);
    catalogConditions.push(condition);
  }

  const sort: Record<string, 1 | -1> = query.sort === "title"
    ? { title: 1, _id: 1 }
    : { releaseDate: -1, _id: -1 };
  const basePipeline = [
    { $match: trackFilter },
    {
      $lookup: {
        from: ArtistModel.collection.name,
        localField: "primaryArtist",
        foreignField: "_id",
        as: "artist",
      },
    },
    { $unwind: "$artist" },
    { $match: { "artist.status": "PUBLISHED" } },
    { $set: { albumId: "$album" } },
    {
      $lookup: {
        from: AlbumModel.collection.name,
        localField: "albumId",
        foreignField: "_id",
        as: "album",
      },
    },
    { $unwind: { path: "$album", preserveNullAndEmptyArrays: true } },
    { $match: { $or: [{ albumId: null }, { $and: [{ "album.status": "PUBLISHED" }, { $expr: { $eq: ["$album.primaryArtist", "$primaryArtist"] } }] }] } },
    ...(lyricsSearch ? [{
      $lookup: {
        from: LyricModel.collection.name,
        let: { trackId: "$_id" },
        pipeline: [
          { $match: { status: "PUBLISHED", $expr: { $eq: ["$track", "$$trackId"] } } },
          { $match: { $or: [
            { unsyncedText: lyricsSearch },
            { unsyncedTranslation: lyricsSearch },
            { "lines.text": lyricsSearch },
            { "lines.transliteration": lyricsSearch },
            { "lines.translation": lyricsSearch },
          ] } },
        ],
        as: "matchingLyrics",
      },
    }] : []),
  ];
  const [result] = await TrackModel.aggregate([
    ...basePipeline,
    ...(conditions.length ? [{ $match: { $and: conditions } }] : []),
    {
      $facet: {
        items: [
          { $sort: sort },
          { $skip: (query.page - 1) * query.limit },
          { $limit: query.limit },
          {
            $project: {
              _id: 0,
              id: { $toString: "$_id" },
              title: "$title",
              slug: "$slug",
              language: "$language",
              recordingType: { $ifNull: ["$recordingType", "NASHEED"] },
              transliteration: "$transliteration",
              durationSeconds: "$durationSeconds",
              offlineAllowed: { $eq: ["$offlineAllowed", true] },
              downloadAllowed: { $eq: ["$downloadAllowed", true] },
              artworkUrl: { $cond: [{ $ifNull: ["$artworkObjectKey", false] }, { $concat: ["/api/catalog/tracks/", "$slug", "/artwork"] }, null] },
              releaseDate: "$releaseDate",
              albumTitle: "$album.title",
              albumSlug: "$album.slug",
              primaryArtist: { name: "$artist.name", slug: "$artist.slug" },
            },
          },
        ],
        total: [{ $count: "value" }],
      },
    },
  ]);
  const total = Number(result?.total?.[0]?.value ?? 0);
  if (total === 0 && query.q && !query.lyrics) {
    const candidates = await TrackModel.aggregate([
      ...basePipeline,
      ...(catalogConditions.length ? [{ $match: { $and: catalogConditions } }] : []),
      { $sort: sort },
      { $limit: 300 },
      { $project: {
        _id: 0,
        id: { $toString: "$_id" },
        title: 1,
        slug: 1,
        language: 1,
        recordingType: { $ifNull: ["$recordingType", "NASHEED"] },
        transliteration: 1,
        durationSeconds: 1,
        offlineAllowed: { $eq: ["$offlineAllowed", true] },
        downloadAllowed: { $eq: ["$downloadAllowed", true] },
        artworkUrl: { $cond: [{ $ifNull: ["$artworkObjectKey", false] }, { $concat: ["/api/catalog/tracks/", "$slug", "/artwork"] }, null] },
        releaseDate: 1,
        albumTitle: "$album.title",
        albumSlug: "$album.slug",
        primaryArtist: { name: "$artist.name", slug: "$artist.slug", aliases: "$artist.aliases" },
      } },
    ]);
    const matches = candidates.filter((item) => fuzzySearchMatches(query.q!, [
      item.title,
      item.transliteration,
      item.primaryArtist?.name,
      ...(item.primaryArtist?.aliases ?? []),
      item.albumTitle,
    ])).map(({ primaryArtist, ...item }) => ({
      ...item,
      primaryArtist: { name: primaryArtist.name, slug: primaryArtist.slug },
    }));
    if (query.sort === "title") matches.sort((left, right) => String(left.title).localeCompare(String(right.title)) || String(left.id).localeCompare(String(right.id)));
    const start = (query.page - 1) * query.limit;
    return {
      items: matches.slice(start, start + query.limit) as (PlayerTrack & { releaseDate?: Date | null; albumTitle?: string; albumSlug?: string })[],
      page: query.page,
      limit: query.limit,
      total: matches.length,
      pages: Math.ceil(matches.length / query.limit),
    };
  }
  return { items: (result?.items ?? []) as (PlayerTrack & { releaseDate?: Date | null; albumTitle?: string; albumSlug?: string })[], page: query.page, limit: query.limit, total, pages: Math.ceil(total / query.limit) };
}

export interface CatalogTrackSummary extends PlayerTrack {
  releaseDate?: Date | null;
  album?: { title: string; slug: string } | null;
  offlineAllowed?: boolean;
}

async function listRelatedPublishedTracks(filter: Record<string, unknown>, limit = 50, offset = 0): Promise<CatalogTrackSummary[]> {
  const items = await TrackModel.aggregate([
    { $match: { ...filter, status: "PUBLISHED" } },
    { $lookup: { from: ArtistModel.collection.name, localField: "primaryArtist", foreignField: "_id", as: "artist" } },
    { $unwind: "$artist" },
    { $match: { "artist.status": "PUBLISHED" } },
    { $set: { albumId: "$album" } },
    { $lookup: { from: AlbumModel.collection.name, localField: "albumId", foreignField: "_id", as: "album" } },
    { $unwind: { path: "$album", preserveNullAndEmptyArrays: true } },
    { $match: { $or: [{ albumId: null }, { $and: [{ "album.status": "PUBLISHED" }, { $expr: { $eq: ["$album.primaryArtist", "$primaryArtist"] } }] }] } },
    { $sort: { releaseDate: -1, _id: -1 } },
    { $skip: Math.max(0, offset) },
    { $limit: Math.max(1, Math.min(500, limit)) },
    { $project: {
      _id: 0,
      id: { $toString: "$_id" },
      title: 1,
      slug: 1,
      language: 1,
      recordingType: { $ifNull: ["$recordingType", "NASHEED"] },
      transliteration: 1,
      durationSeconds: 1,
      offlineAllowed: { $eq: ["$offlineAllowed", true] },
      artworkUrl: { $cond: [{ $ifNull: ["$artworkObjectKey", false] }, { $concat: ["/api/catalog/tracks/", "$slug", "/artwork"] }, null] },
      releaseDate: 1,
      primaryArtist: { name: "$artist.name", slug: "$artist.slug" },
      album: { $cond: [{ $ifNull: ["$album._id", false] }, { title: "$album.title", slug: "$album.slug" }, null] },
    } },
  ]);
  return items as CatalogTrackSummary[];
}

/** Complete published recording counts for a small set of artist slugs, with the same visibility rules as artist pages. */
export async function publishedArtistRecordingCounts(slugs: string[]): Promise<Record<string, number>> {
  const unique = [...new Set(slugs)].slice(0, 4);
  if (!unique.length) return {};
  await connectToDatabase();
  const rows = await TrackModel.aggregate([
    { $match: { status: "PUBLISHED" } },
    { $lookup: { from: ArtistModel.collection.name, localField: "primaryArtist", foreignField: "_id", as: "artist" } },
    { $unwind: "$artist" },
    { $match: { "artist.status": "PUBLISHED", "artist.slug": { $in: unique } } },
    { $set: { albumId: "$album" } },
    { $lookup: { from: AlbumModel.collection.name, localField: "albumId", foreignField: "_id", as: "album" } },
    { $unwind: { path: "$album", preserveNullAndEmptyArrays: true } },
    { $match: { $or: [{ albumId: null }, { $and: [{ "album.status": "PUBLISHED" }, { $expr: { $eq: ["$album.primaryArtist", "$primaryArtist"] } }] }] } },
    { $group: { _id: "$artist.slug", count: { $sum: 1 } } },
  ]);
  return Object.fromEntries(rows.map((row: { _id: string; count: number }) => [row._id, row.count]));
}

/** Complete totals use the same visibility rules as the paginated catalog. */
async function publishedTrackSummary(filter: Record<string, unknown>) {
  const [summary] = await TrackModel.aggregate<{ count: number; seconds: number; languages: string[] }>([
    ...publicTrackPipeline(filter),
    { $group: { _id: null, count: { $sum: 1 }, seconds: { $sum: { $ifNull: ["$durationSeconds", 0] } }, languages: { $addToSet: "$language" } } },
  ]);
  return { count: summary?.count ?? 0, seconds: summary?.seconds ?? 0, languages: (summary?.languages ?? []).filter((language): language is string => typeof language === "string" && Boolean(language)).sort() };
}

export async function getPublishedArtistBySlug(slug: string, requestedPage = 1, requestedAlbumPage = 1) {
  await connectToDatabase();
  const artist = await ArtistModel.findOne({ slug: { $in: slugCandidates(slug) }, status: "PUBLISHED" })
    .select("name slug aliases biography").lean();
  if (!artist) return null;
  const filter = { primaryArtist: artist._id };
  const [albumCount, tracks, summary] = await Promise.all([
    AlbumModel.countDocuments({ primaryArtist: artist._id, status: "PUBLISHED" }),
    listRelatedPublishedTracks(filter, 300),
    publishedTrackSummary(filter),
  ]);
  const pages = Math.max(1, Math.ceil(summary.count / 24));
  const page = Math.max(1, Math.min(requestedPage, pages));
  const albumPages = Math.max(1, Math.ceil(albumCount / 24));
  const albumPage = Math.max(1, Math.min(requestedAlbumPage, albumPages));
  const [pageTracks, albums] = await Promise.all([
    listRelatedPublishedTracks(filter, 24, (page - 1) * 24),
    AlbumModel.find({ primaryArtist: artist._id, status: "PUBLISHED" }).select("title slug releaseDate").sort({ releaseDate: -1, _id: -1 }).skip((albumPage - 1) * 24).limit(24).lean(),
  ]);
  return {
    id: artist._id.toString(), name: artist.name, slug: artist.slug,
    aliases: artist.aliases ?? [], biography: artist.biography,
    albums: albums.map((album) => ({ title: album.title, slug: album.slug, releaseDate: album.releaseDate })),
    albumCount, albumPage, albumPages, tracks, pageTracks, summary, page, pages,
  };
}

export async function getPublishedAlbumBySlug(slug: string, requestedPage = 1) {
  await connectToDatabase();
  const album = await AlbumModel.findOne({ slug: { $in: slugCandidates(slug) }, status: "PUBLISHED" })
    .select("title slug primaryArtist releaseDate").lean();
  if (!album) return null;
  const artist = await ArtistModel.findOne({ _id: album.primaryArtist, status: "PUBLISHED" }).select("name slug").lean();
  if (!artist) return null;
  const filter = { album: album._id };
  const [tracks, summary] = await Promise.all([listRelatedPublishedTracks(filter, 100), publishedTrackSummary(filter)]);
  const pages = Math.max(1, Math.ceil(summary.count / 24));
  const page = Math.max(1, Math.min(requestedPage, pages));
  const pageTracks = await listRelatedPublishedTracks(filter, 24, (page - 1) * 24);
  return { id: album._id.toString(), title: album.title, slug: album.slug, releaseDate: album.releaseDate,
    artist: { name: artist.name, slug: artist.slug }, tracks, pageTracks, summary, page, pages };
}

async function getPublishedTrackDetails(slug: string) {
  await connectToDatabase();
  const track = await TrackModel.findOne({ slug: { $in: slugCandidates(slug) }, status: "PUBLISHED" })
    .select("title slug primaryArtist album language transliteration description credits durationSeconds releaseDate offlineAllowed downloadAllowed recordingType instrumentation moods +artworkObjectKey")
    .lean();
  if (!track) return null;
  const [artist, album, lyrics] = await Promise.all([
    ArtistModel.findOne({ _id: track.primaryArtist, status: "PUBLISHED" }).select("name slug").lean(),
    track.album
      ? AlbumModel.findOne({ _id: track.album, primaryArtist: track.primaryArtist, status: "PUBLISHED" }).select("title slug").lean()
      : Promise.resolve(null),
    LyricModel.findOne({ track: track._id, status: "PUBLISHED" }).select("language translationLanguage lines unsyncedText unsyncedTranslation").lean(),
  ]);
  if (!artist || (track.album && !album)) return null;
  const estimatedLegacyLyrics = lyrics && lyrics.lines.length === 0 && lyrics.unsyncedText
    ? parseSubmissionLyrics(lyrics.unsyncedText, lyrics.unsyncedTranslation, track.durationSeconds)
    : null;
  const result = {
    id: track._id.toString(),
    title: track.title,
    slug: track.slug,
    language: track.language,
    transliteration: track.transliteration,
    description: track.description,
    credits: track.credits,
    durationSeconds: track.durationSeconds,
    offlineAllowed: track.offlineAllowed === true,
    downloadAllowed: track.downloadAllowed === true,
    recordingType: track.recordingType ?? "NASHEED",
    instrumentation: track.instrumentation ?? null,
    moods: normalizeMoods(track.moods),
    artworkUrl: track.artworkObjectKey ? `/api/catalog/tracks/${encodeURIComponent(track.slug)}/artwork` : null,
    releaseDate: track.releaseDate,
    primaryArtist: { name: artist.name, slug: artist.slug },
    album: album ? { title: album.title, slug: album.slug } : null,
    lyrics: lyrics ? {
      language: lyrics.language,
      translationLanguage: lyrics.translationLanguage,
      lines: lyrics.lines.length ? lyrics.lines : estimatedLegacyLyrics?.lines ?? [],
      unsyncedText: lyrics.lines.length ? lyrics.unsyncedText : estimatedLegacyLyrics?.unsyncedText ?? lyrics.unsyncedText,
      unsyncedTranslation: lyrics.lines.length ? lyrics.unsyncedTranslation : estimatedLegacyLyrics?.unsyncedTranslation ?? lyrics.unsyncedTranslation,
    } : null,
  };
  return { track: result, artworkObjectKey: track.artworkObjectKey ?? null };
}

/** Public detail response: never expose private storage keys to the client. */
export async function getPublishedTrackBySlug(slug: string) {
  return (await getPublishedTrackDetails(slug))?.track ?? null;
}

/** Server-only card data, including the already-validated cover key. */
export async function getPublishedTrackForOg(slug: string) {
  return getPublishedTrackDetails(slug);
}

export async function getPublishedTrackMediaBySlug(slug: string) {
  await connectToDatabase();
  const track = await TrackModel.findOne({ slug: { $in: slugCandidates(slug) } })
    .select("status durationSeconds primaryArtist album +mediaObjectKey")
    .lean();
  if (!track?.mediaObjectKey) return null;
  const [artist, album] = await Promise.all([
    ArtistModel.findById(track.primaryArtist).select("status").lean(),
    track.album
      ? AlbumModel.findOne({ _id: track.album, primaryArtist: track.primaryArtist }).select("status").lean()
      : Promise.resolve(null),
  ]);
  if (!canStreamPublishedTrack({
    trackStatus: track.status,
    artistStatus: artist?.status ?? null,
    albumRequired: Boolean(track.album),
    albumStatus: album?.status ?? null,
  })) return null;
  return { mediaObjectKey: track.mediaObjectKey, durationSeconds: track.durationSeconds };
}

export async function getOfflineEligibleTrackMediaBySlug(slug: string) {
  await connectToDatabase();
  const track = await TrackModel.findOne({ slug: { $in: slugCandidates(slug) }, status: "PUBLISHED", offlineAllowed: true })
    .select("status durationSeconds primaryArtist album +mediaObjectKey")
    .lean();
  if (!track?.mediaObjectKey) return null;
  const [artist, album] = await Promise.all([
    ArtistModel.findById(track.primaryArtist).select("status").lean(),
    track.album
      ? AlbumModel.findOne({ _id: track.album, primaryArtist: track.primaryArtist }).select("status").lean()
      : Promise.resolve(null),
  ]);
  if (!canStreamPublishedTrack({
    trackStatus: track.status,
    artistStatus: artist?.status ?? null,
    albumRequired: Boolean(track.album),
    albumStatus: album?.status ?? null,
  })) return null;
  return { mediaObjectKey: track.mediaObjectKey, durationSeconds: track.durationSeconds };
}

export async function getPublishedTrackArtworkBySlug(slug: string) {
  await connectToDatabase();
  // Resolve publication visibility in one database round trip rather than
  // fetching the track, artist and album separately for every cover image.
  const [track] = await TrackModel.aggregate<{ artworkObjectKey: string }>([
    { $match: { slug: { $in: slugCandidates(slug) }, status: "PUBLISHED", artworkObjectKey: { $exists: true, $nin: [null, ""] } } },
    { $lookup: { from: ArtistModel.collection.name, localField: "primaryArtist", foreignField: "_id", as: "artist" } },
    { $unwind: "$artist" },
    { $match: { "artist.status": "PUBLISHED" } },
    { $lookup: { from: AlbumModel.collection.name, localField: "album", foreignField: "_id", as: "artworkAlbum" } },
    { $unwind: { path: "$artworkAlbum", preserveNullAndEmptyArrays: true } },
    { $match: { $or: [
      { album: null },
      { $and: [{ "artworkAlbum.status": "PUBLISHED" }, { $expr: { $eq: ["$artworkAlbum.primaryArtist", "$primaryArtist"] } }] },
    ] } },
    { $project: { _id: 0, artworkObjectKey: 1 } },
    { $limit: 1 },
  ]);
  return track ?? null;
}

export async function listPublishedTracks(limit = 24): Promise<PlayerTrack[]> {
  await connectToDatabase();
  return listRelatedPublishedTracks({}, limit);
}

export async function listPublishedTracksByRightsHolder(userId: string, limit = 50): Promise<CatalogTrackSummary[]> {
  await connectToDatabase();
  if (!Types.ObjectId.isValid(userId)) return [];
  return listRelatedPublishedTracks({ rightsDeclaredBy: new Types.ObjectId(userId) }, limit);
}

export async function listNewReleases(page = 1, limit = 24) {
  await connectToDatabase();
  const [result] = await AlbumModel.aggregate([
    { $match: { status: "PUBLISHED", releaseDate: { $ne: null } } },
    { $lookup: { from: ArtistModel.collection.name, localField: "primaryArtist", foreignField: "_id", as: "artist" } },
    { $unwind: "$artist" },
    { $match: { "artist.status": "PUBLISHED" } },
    {
      $lookup: {
        from: TrackModel.collection.name,
        let: { albumId: "$_id", artistId: "$primaryArtist" },
        pipeline: [
          { $match: { $expr: { $and: [
            { $eq: ["$album", "$$albumId"] },
            { $eq: ["$primaryArtist", "$$artistId"] },
            { $eq: ["$status", "PUBLISHED"] },
          ] } } },
          { $count: "value" },
        ],
        as: "publishedTracks",
      },
    },
    { $addFields: { trackCount: { $ifNull: [{ $arrayElemAt: ["$publishedTracks.value", 0] }, 0] } } },
    { $match: { trackCount: { $gt: 0 } } },
    { $sort: { releaseDate: -1, _id: -1 } },
    { $facet: {
      items: [
        { $skip: (page - 1) * limit },
        { $limit: limit },
        { $lookup: {
          from: TrackModel.collection.name,
          let: { albumId: "$_id", artistId: "$primaryArtist" },
          pipeline: [
            { $match: { artworkObjectKey: { $exists: true, $nin: [null, ""] }, status: "PUBLISHED", $expr: { $and: [{ $eq: ["$album", "$$albumId"] }, { $eq: ["$primaryArtist", "$$artistId"] }] } } },
            { $sort: { _id: 1 } }, { $limit: 3 }, { $project: { _id: 0, slug: 1 } },
          ],
          as: "artworkTracks",
        } },
        { $project: {
          _id: 0,
          id: { $toString: "$_id" },
          title: 1,
          slug: 1,
          releaseDate: 1,
          trackCount: 1,
          artworkTracks: 1,
          artist: { name: "$artist.name", slug: "$artist.slug" },
        } },
      ],
      total: [{ $count: "value" }],
    } },
  ]);
  const total = Number(result?.total?.[0]?.value ?? 0);
  return { items: ((result?.items ?? []) as (NewReleaseSummary & { artworkTracks?: { slug: string }[] })[]).map(({ artworkTracks, ...album }) => ({ ...album, artworkUrls: (artworkTracks ?? []).map((track) => `/api/catalog/tracks/${encodeURIComponent(track.slug)}/artwork`) })), page, limit, total, pages: Math.ceil(total / limit) };
}

export interface NewReleaseSummary {
  id: string;
  title: string;
  slug: string;
  releaseDate: Date;
  trackCount: number;
  artist: { name: string; slug: string };
}

export type TrendingTrack = PlayerTrack & { plays: number; album?: { title: string; slug: string } | null };

/** Ranking stages shared by the trending shelf and the paginated chart. */
function trendingStages(days: number): PipelineStage[] {
  const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
  return [
    { $match: { playedAt: { $gte: since }, $or: [{ secondsPlayed: { $gte: 30 } }, { completed: true }] } },
    { $group: { _id: "$track", plays: { $sum: 1 }, lastListenedAt: { $max: "$playedAt" } } },
    { $lookup: { from: TrackModel.collection.name, localField: "_id", foreignField: "_id", as: "track" } },
    { $unwind: "$track" },
    { $match: { "track.status": "PUBLISHED" } },
    { $lookup: { from: ArtistModel.collection.name, localField: "track.primaryArtist", foreignField: "_id", as: "artist" } },
    { $unwind: "$artist" },
    { $match: { "artist.status": "PUBLISHED" } },
    { $lookup: {
      from: AlbumModel.collection.name,
      let: { albumId: "$track.album", artistId: "$track.primaryArtist" },
      pipeline: [{ $match: { $expr: { $and: [
        { $eq: ["$_id", "$$albumId"] },
        { $eq: ["$primaryArtist", "$$artistId"] },
        { $eq: ["$status", "PUBLISHED"] },
      ] } } }],
      as: "album",
    } },
    { $unwind: { path: "$album", preserveNullAndEmptyArrays: true } },
    { $match: { $or: [{ "track.album": null }, { album: { $ne: null } }] } },
    { $sort: { plays: -1, lastListenedAt: -1, _id: 1 } },
  ];
}

const trendingProjection: PipelineStage.Project = { $project: {
  _id: 0,
  id: { $toString: "$track._id" },
  title: "$track.title",
  slug: "$track.slug",
  language: "$track.language",
  recordingType: { $ifNull: ["$track.recordingType", "NASHEED"] },
  transliteration: "$track.transliteration",
  durationSeconds: "$track.durationSeconds",
  offlineAllowed: { $eq: ["$track.offlineAllowed", true] },
  downloadAllowed: { $eq: ["$track.downloadAllowed", true] },
  artworkUrl: { $cond: [{ $ifNull: ["$track.artworkObjectKey", false] }, { $concat: ["/api/catalog/tracks/", "$track.slug", "/artwork"] }, null] },
  plays: 1,
  primaryArtist: { name: "$artist.name", slug: "$artist.slug" },
  album: { $cond: [{ $ifNull: ["$album._id", false] }, { title: "$album.title", slug: "$album.slug" }, null] },
} };

export async function listTrendingTracks(limit = 24, days = 30) {
  await connectToDatabase();
  const items = await ListeningHistoryModel.aggregate([
    ...trendingStages(days),
    { $limit: Math.max(1, Math.min(50, limit)) },
    trendingProjection,
  ]);
  return items as TrendingTrack[];
}

/** One page of the trending chart, which ranks at most `maxRank` recordings. */
export async function listTrendingTracksPage(page = 1, limit = 20, days = 30, maxRank = 100) {
  await connectToDatabase();
  const safeLimit = Math.max(1, Math.min(50, limit));
  const [result] = await ListeningHistoryModel.aggregate([
    ...trendingStages(days),
    { $limit: maxRank },
    { $facet: {
      items: [{ $skip: (Math.max(1, page) - 1) * safeLimit }, { $limit: safeLimit }, trendingProjection],
      total: [{ $count: "value" }],
    } },
  ]);
  const total = Number(result?.total?.[0]?.value ?? 0);
  return { items: (result?.items ?? []) as TrendingTrack[], page, limit: safeLimit, total, pages: Math.ceil(total / safeLimit) };
}

/** Published recordings per language for browse categories, using the same visibility rules as search. */
export async function countPublishedTracksByLanguage() {
  await connectToDatabase();
  const rows = await TrackModel.aggregate([
    { $match: { status: "PUBLISHED" } },
    { $lookup: { from: ArtistModel.collection.name, localField: "primaryArtist", foreignField: "_id", as: "artist" } },
    { $unwind: "$artist" },
    { $match: { "artist.status": "PUBLISHED" } },
    { $set: { albumId: "$album" } },
    { $lookup: { from: AlbumModel.collection.name, localField: "albumId", foreignField: "_id", as: "album" } },
    { $unwind: { path: "$album", preserveNullAndEmptyArrays: true } },
    { $match: { $or: [{ albumId: null }, { $and: [{ "album.status": "PUBLISHED" }, { $expr: { $eq: ["$album.primaryArtist", "$primaryArtist"] } }] }] } },
    { $group: { _id: "$language", count: { $sum: 1 } } },
    { $sort: { count: -1, _id: 1 } },
  ]);
  return rows
    .filter((row) => typeof row._id === "string" && row._id)
    .map((row) => ({ language: row._id as string, count: Number(row.count) || 0 }));
}

/** Published recordings per content label; legacy records without a label remain nasheeds. */
export async function countPublishedTracksByRecordingType(): Promise<Record<RecordingType, number>> {
  await connectToDatabase();
  const rows = await TrackModel.aggregate([
    ...publicTrackPipeline(),
    { $set: { recordingType: { $ifNull: ["$recordingType", "NASHEED"] } } },
    { $group: { _id: "$recordingType", count: { $sum: 1 } } },
  ]);
  const counts = Object.fromEntries(recordingTypeValues.map((type) => [type, 0])) as Record<RecordingType, number>;
  for (const row of rows) if (typeof row._id === "string" && row._id in counts) counts[row._id as RecordingType] = Number(row.count) || 0;
  return counts;
}

/** The public visibility pipeline shared by the aggregate counters below. */
function publicTrackPipeline(match: Record<string, unknown> = {}): PipelineStage[] {
  return [
    { $match: { status: "PUBLISHED", ...match } },
    { $lookup: { from: ArtistModel.collection.name, localField: "primaryArtist", foreignField: "_id", as: "artist" } },
    { $unwind: "$artist" },
    { $match: { "artist.status": "PUBLISHED" } },
    { $set: { albumId: "$album" } },
    { $lookup: { from: AlbumModel.collection.name, localField: "albumId", foreignField: "_id", as: "album" } },
    { $unwind: { path: "$album", preserveNullAndEmptyArrays: true } },
    { $match: { $or: [{ albumId: null }, { $and: [{ "album.status": "PUBLISHED" }, { $expr: { $eq: ["$album.primaryArtist", "$primaryArtist"] } }] }] } },
  ];
}

/** Count only recordings reachable in the public catalog. */
export async function countPublicRecordings() {
  await connectToDatabase();
  const [result] = await TrackModel.aggregate<{ count: number }>([...publicTrackPipeline(), { $count: "count" }]);
  return result?.count ?? 0;
}

/** Published recordings per mood or occasion, for stations and the Ramadan collection. */
export async function countPublishedTracksByMood(): Promise<Record<Mood, number>> {
  await connectToDatabase();
  const rows = await TrackModel.aggregate([
    ...publicTrackPipeline({ "moods.0": { $exists: true } }),
    { $unwind: "$moods" },
    { $group: { _id: "$moods", count: { $sum: 1 } } },
  ]);
  const counts = Object.fromEntries(moodValues.map((mood) => [mood, 0])) as Record<Mood, number>;
  for (const row of rows) if (typeof row._id === "string" && row._id in counts) counts[row._id as Mood] = Number(row.count) || 0;
  return counts;
}

/** Published recordings per performance style, for the "Vocals only" filter. */
export async function countPublishedTracksByInstrumentation(): Promise<Partial<Record<Instrumentation, number>>> {
  await connectToDatabase();
  const rows = await TrackModel.aggregate([
    ...publicTrackPipeline({ instrumentation: { $type: "string" } }),
    { $group: { _id: "$instrumentation", count: { $sum: 1 } } },
  ]);
  return Object.fromEntries(rows.filter((row) => typeof row._id === "string").map((row) => [row._id, Number(row.count) || 0]));
}

/**
 * What to play when a queue runs out: recordings that share a mood with the last one, then its artist,
 * then its language, then whatever listeners are enjoying. Already-heard tracks are skipped.
 */
export async function listAutoplayTracks(input: { afterTrackId: string; excludeIds?: string[]; limit?: number }): Promise<PlayerTrack[]> {
  await connectToDatabase();
  if (!Types.ObjectId.isValid(input.afterTrackId)) return [];
  const seed = await TrackModel.findOne({ _id: new Types.ObjectId(input.afterTrackId), status: "PUBLISHED" })
    .select("primaryArtist language moods instrumentation")
    .lean();
  const limit = Math.max(1, Math.min(10, input.limit ?? 5));
  const exclude = [input.afterTrackId, ...(input.excludeIds ?? [])]
    .filter((id) => Types.ObjectId.isValid(id))
    .slice(0, 500)
    .map((id) => new Types.ObjectId(id));
  const moods = normalizeMoods(seed?.moods);
  const project = {
    _id: 0,
    id: { $toString: "$_id" },
    title: 1,
    slug: 1,
    language: 1,
    recordingType: { $ifNull: ["$recordingType", "NASHEED"] },
    durationSeconds: 1,
    offlineAllowed: { $eq: ["$offlineAllowed", true] },
    artworkUrl: { $cond: [{ $ifNull: ["$artworkObjectKey", false] }, { $concat: ["/api/catalog/tracks/", "$slug", "/artwork"] }, null] },
    primaryArtist: { name: "$artist.name", slug: "$artist.slug" },
  };
  const rows = await TrackModel.aggregate([
    ...publicTrackPipeline({ _id: { $nin: exclude } }),
    { $set: {
      autoplayScore: {
        $add: [
          { $multiply: [{ $size: { $setIntersection: [{ $ifNull: ["$moods", []] }, moods] } }, 4] },
          { $cond: [{ $eq: ["$primaryArtist", seed?.primaryArtist ?? null] }, 3, 0] },
          { $cond: [{ $eq: ["$language", seed?.language ?? null] }, 2, 0] },
          { $cond: [{ $and: [{ $ne: [seed?.instrumentation ?? null, null] }, { $eq: ["$instrumentation", seed?.instrumentation ?? null] }] }, 2, 0] },
        ],
      },
    } },
    { $sort: { autoplayScore: -1, releaseDate: -1, _id: -1 } },
    { $limit: 30 },
    { $project: { ...project, autoplayScore: 1 } },
  ]);
  // Equally good matches are shuffled so the same handful does not repeat every time.
  const ranked = (rows as Array<PlayerTrack & { autoplayScore: number }>)
    .map((row) => ({ row, tieBreak: Math.random() }))
    .sort((left, right) => right.row.autoplayScore - left.row.autoplayScore || left.tieBreak - right.tieBreak)
    .slice(0, limit);
  return ranked.map(({ row }) => {
    const { autoplayScore: _score, ...track } = row;
    void _score;
    return track;
  });
}

/** Audio a listener may save as a file: published, publicly visible, and the uploader allowed downloads. */
export async function getDownloadableTrackBySlug(slug: string) {
  await connectToDatabase();
  const track = await TrackModel.findOne({ slug: { $in: slugCandidates(slug) }, status: "PUBLISHED", downloadAllowed: true })
    .select("title status primaryArtist album +mediaObjectKey")
    .lean();
  if (!track?.mediaObjectKey) return null;
  const [artist, album] = await Promise.all([
    ArtistModel.findById(track.primaryArtist).select("status name").lean(),
    track.album ? AlbumModel.findOne({ _id: track.album, primaryArtist: track.primaryArtist }).select("status").lean() : Promise.resolve(null),
  ]);
  if (!canStreamPublishedTrack({ trackStatus: track.status, artistStatus: artist?.status ?? null, albumRequired: Boolean(track.album), albumStatus: album?.status ?? null })) return null;
  return { mediaObjectKey: track.mediaObjectKey, title: track.title, artist: artist?.name ?? "" };
}
