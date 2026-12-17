import { playlistContainsTrack } from "@/lib/library/playlist-membership";
import "server-only";
import { Types } from "mongoose";
import { connectToDatabase } from "@/lib/db/connect";
import { isExactPlaylistOrder } from "@/lib/validation/library";
import { FavoriteModel } from "@/models/favorite";
import { ListeningHistoryModel } from "@/models/listening-history";
import { ArtistModel } from "@/models/artist";
import { AlbumModel } from "@/models/album";
import { AlbumFavoriteModel } from "@/models/album-favorite";
import { FollowModel } from "@/models/follow";
import { PlaylistModel, type PlaylistEntry } from "@/models/playlist";
import { TrackModel } from "@/models/track";
import { escapeRegex } from "@/lib/validation/catalog";

export class LibraryResourceError extends Error {
  constructor(readonly status: 404 | 409, message: string) {
    super(message);
    this.name = "LibraryResourceError";
  }
}

const id = (value: string) => new Types.ObjectId(value);

export async function listFavoriteTracks(userId: string, page: number, limit: number) {
  await connectToDatabase();
  const [result] = await FavoriteModel.aggregate([
    { $match: { user: id(userId) } },
    {
      $lookup: {
        from: TrackModel.collection.name,
        localField: "track",
        foreignField: "_id",
        as: "track",
      },
    },
    { $unwind: "$track" },
    { $match: { "track.status": "PUBLISHED" } },
    { $lookup: { from: ArtistModel.collection.name, localField: "track.primaryArtist", foreignField: "_id", as: "artist" } },
    { $unwind: "$artist" },
    { $match: { "artist.status": "PUBLISHED" } },
    { $lookup: { from: AlbumModel.collection.name, localField: "track.album", foreignField: "_id", as: "album" } },
    { $unwind: { path: "$album", preserveNullAndEmptyArrays: true } },
    { $match: { $or: [{ "track.album": null }, { $and: [{ "album.status": "PUBLISHED" }, { $expr: { $eq: ["$album.primaryArtist", "$track.primaryArtist"] } }] }] } },
    { $sort: { createdAt: -1, _id: -1 } },
    {
      $facet: {
        items: [
          { $skip: (page - 1) * limit },
          { $limit: limit },
          {
            $project: {
              _id: 0,
              savedAt: "$createdAt",
              track: {
                id: { $toString: "$track._id" },
                title: "$track.title",
                slug: "$track.slug",
                primaryArtist: { name: "$artist.name", slug: "$artist.slug" },
                language: "$track.language",
                transliteration: "$track.transliteration",
                durationSeconds: "$track.durationSeconds",
                offlineAllowed: { $eq: ["$track.offlineAllowed", true] },
                releaseDate: "$track.releaseDate",
                artworkUrl: { $cond: [{ $ifNull: ["$track.artworkObjectKey", false] }, { $concat: ["/api/catalog/tracks/", "$track.slug", "/artwork"] }, null] },
                album: { $cond: [{ $ifNull: ["$album._id", false] }, { title: "$album.title", slug: "$album.slug" }, null] },
              },
            },
          },
        ],
        total: [{ $count: "value" }],
      },
    },
  ]);
  const total = Number(result?.total?.[0]?.value ?? 0);
  return { items: result?.items ?? [], page, limit, total, pages: Math.ceil(total / limit) };
}

export async function listSavedAlbums(userId: string, page: number, limit: number) {
  await connectToDatabase();
  const [result] = await AlbumFavoriteModel.aggregate([
    { $match: { user: id(userId) } },
    { $lookup: { from: AlbumModel.collection.name, localField: "album", foreignField: "_id", as: "album" } },
    { $unwind: "$album" },
    { $match: { "album.status": "PUBLISHED" } },
    { $lookup: { from: ArtistModel.collection.name, localField: "album.primaryArtist", foreignField: "_id", as: "artist" } },
    { $unwind: "$artist" },
    { $match: { "artist.status": "PUBLISHED" } },
    { $sort: { createdAt: -1, _id: -1 } },
    { $facet: {
      items: [
        { $skip: (page - 1) * limit },
        { $limit: limit },
        { $project: {
          _id: 0,
          savedAt: "$createdAt",
          album: {
            id: { $toString: "$album._id" },
            title: "$album.title",
            slug: "$album.slug",
            releaseDate: "$album.releaseDate",
            artist: { name: "$artist.name", slug: "$artist.slug" },
          },
        } },
      ],
      total: [{ $count: "value" }],
    } },
  ]);
  const total = Number(result?.total?.[0]?.value ?? 0);
  return { items: result?.items ?? [], page, limit, total, pages: Math.ceil(total / limit) };
}

export async function setAlbumSaved(userId: string, albumId: string, saved: boolean) {
  await connectToDatabase();
  const user = id(userId);
  const album = id(albumId);
  if (saved) {
    const publishedAlbum = await AlbumModel.findOne({ _id: album, status: "PUBLISHED" }).select("primaryArtist").lean();
    if (!publishedAlbum || !await ArtistModel.exists({ _id: publishedAlbum.primaryArtist, status: "PUBLISHED" })) {
      throw new LibraryResourceError(404, "Published album not found.");
    }
    await AlbumFavoriteModel.updateOne(
      { user, album },
      { $setOnInsert: { user, album } },
      { upsert: true, setDefaultsOnInsert: true },
    ).catch((error: unknown) => {
      if (typeof error === "object" && error !== null && "code" in error && error.code === 11000) return;
      throw error;
    });
    return { saved: true };
  }
  await AlbumFavoriteModel.deleteOne({ user, album });
  return { saved: false };
}

export async function isAlbumSaved(userId: string, albumId: string) {
  await connectToDatabase();
  const album = id(albumId);
  const publishedAlbum = await AlbumModel.findOne({ _id: album, status: "PUBLISHED" }).select("primaryArtist").lean();
  if (!publishedAlbum || !await ArtistModel.exists({ _id: publishedAlbum.primaryArtist, status: "PUBLISHED" })) return false;
  return Boolean(await AlbumFavoriteModel.exists({ user: id(userId), album }));
}

export async function listFollowedArtists(userId: string, page: number, limit: number) {
  await connectToDatabase();
  const [result] = await FollowModel.aggregate([
    { $match: { user: id(userId) } },
    { $lookup: { from: ArtistModel.collection.name, localField: "artist", foreignField: "_id", as: "artist" } },
    { $unwind: "$artist" },
    { $match: { "artist.status": "PUBLISHED" } },
    { $sort: { createdAt: -1, _id: -1 } },
    { $facet: {
      items: [
        { $skip: (page - 1) * limit },
        { $limit: limit },
        { $project: { _id: 0, followedAt: "$createdAt", artist: { id: { $toString: "$artist._id" }, name: "$artist.name", slug: "$artist.slug" } } },
      ],
      total: [{ $count: "value" }],
    } },
  ]);
  const total = Number(result?.total?.[0]?.value ?? 0);
  return { items: result?.items ?? [], page, limit, total, pages: Math.ceil(total / limit) };
}

export async function setArtistFollowed(userId: string, artistId: string, followed: boolean) {
  await connectToDatabase();
  const user = id(userId);
  const artist = id(artistId);
  if (followed) {
    if (!await ArtistModel.exists({ _id: artist, status: "PUBLISHED" })) {
      throw new LibraryResourceError(404, "Published artist not found.");
    }
    await FollowModel.updateOne(
      { user, artist },
      { $setOnInsert: { user, artist } },
      { upsert: true, setDefaultsOnInsert: true },
    ).catch((error: unknown) => {
      if (typeof error === "object" && error !== null && "code" in error && error.code === 11000) return;
      throw error;
    });
    return { followed: true };
  }
  await FollowModel.deleteOne({ user, artist });
  return { followed: false };
}

export async function isArtistFollowed(userId: string, artistId: string) {
  await connectToDatabase();
  const artist = id(artistId);
  if (!await ArtistModel.exists({ _id: artist, status: "PUBLISHED" })) return false;
  return Boolean(await FollowModel.exists({ user: id(userId), artist }));
}

export async function isTrackFavorite(userId: string, trackId: string) {
  await connectToDatabase();
  return Boolean(await FavoriteModel.exists({ user: id(userId), track: id(trackId) }));
}

export async function setTrackFavorite(userId: string, trackId: string, favorite: boolean) {
  await connectToDatabase();
  const user = id(userId);
  const track = id(trackId);

  if (favorite) {
    const publishedTrack = await TrackModel.exists({ _id: track, status: "PUBLISHED" });
    if (!publishedTrack) throw new LibraryResourceError(404, "Published track not found.");
    await FavoriteModel.updateOne(
      { user, track },
      { $setOnInsert: { user, track } },
      { upsert: true, setDefaultsOnInsert: true },
    ).catch((error: unknown) => {
      if (typeof error === "object" && error !== null && "code" in error && error.code === 11000) return;
      throw error;
    });
    return { favorited: true };
  }

  await FavoriteModel.deleteOne({ user, track });
  return { favorited: false };
}

export async function listPlaylists(userId: string, page = 1, limit = 24, trackId?: string) {
  await connectToDatabase();
  const filter = { owner: id(userId) };
  const [playlists, total] = await Promise.all([
    PlaylistModel.find(filter)
    .select("title description visibility tracks createdAt updatedAt")
    .sort({ updatedAt: -1, _id: -1 })
    .skip((page - 1) * limit)
    .limit(limit)
    .lean(),
    PlaylistModel.countDocuments(filter),
  ]);
  const trackIds = [...new Set(playlists.flatMap((playlist) => playlist.tracks.map((entry) => String(entry.track))))];
  const artworkTracks = trackIds.length && !trackId ? await TrackModel.find({ _id: { $in: trackIds }, status: "PUBLISHED", artworkObjectKey: { $exists: true, $nin: [null, ""] } }).select("slug primaryArtist").populate({ path: "primaryArtist", match: { status: "PUBLISHED" }, select: "_id" }).lean() : [];
  const artworkById = new Map(artworkTracks.filter((track) => track.primaryArtist).map((track) => [String(track._id), `/api/catalog/tracks/${encodeURIComponent(track.slug)}/artwork`]));
  return {
    items: playlists.map(({ tracks, _id, ...playlist }) => ({ ...playlist, id: _id.toString(), trackCount: tracks.length, artworkUrls: tracks.map((entry) => artworkById.get(String(entry.track))).filter((url): url is string => Boolean(url)).slice(0, 3), ...(trackId ? { containsTrack: playlistContainsTrack(tracks, trackId) } : {}) })),
    page,
    limit,
    total,
    pages: Math.ceil(total / limit),
  };
}

export async function createPlaylist(userId: string, input: {
  title: string;
  description?: string;
  visibility: "PUBLIC" | "UNLISTED" | "PRIVATE";
}) {
  await connectToDatabase();
  const playlist = await PlaylistModel.create({ owner: id(userId), ...input });
  return {
    id: playlist._id.toString(),
    title: playlist.title,
    description: playlist.description,
    visibility: playlist.visibility,
    trackCount: 0,
    createdAt: playlist.createdAt,
    updatedAt: playlist.updatedAt,
  };
}

async function loadPlaylist(input: { playlistId: string; ownerId?: string; publicOnly?: boolean }) {
  await connectToDatabase();
  return PlaylistModel.findOne({
    _id: id(input.playlistId),
    ...(input.ownerId ? { owner: id(input.ownerId) } : {}),
    ...(input.publicOnly ? { visibility: { $in: ["PUBLIC", "UNLISTED"] }, $or: [{ moderationStatus: "ACTIVE" }, { moderationStatus: { $exists: false } }] } : {}),
  })
    .select("owner title description visibility tracks createdAt updatedAt")
    .populate({
      path: "tracks.track",
      match: { status: "PUBLISHED" },
      select: "title slug primaryArtist language transliteration durationSeconds releaseDate offlineAllowed +artworkObjectKey",
      populate: { path: "primaryArtist", match: { status: "PUBLISHED" }, select: "name slug" },
    })
    .lean();
}

function serializePlaylist(playlist: NonNullable<Awaited<ReturnType<typeof loadPlaylist>>>) {
  const tracks = playlist.tracks.flatMap((entry) => {
    const track = entry.track as unknown as {
      _id: Types.ObjectId | string;
      slug: string;
      title: string;
      language: string;
      transliteration?: string;
      durationSeconds: number;
      offlineAllowed?: boolean;
      artworkObjectKey?: string;
      primaryArtist?: { name?: string; slug?: string } | Types.ObjectId | null;
    };
    if (!track || typeof track !== "object" || !("title" in track) || !track.primaryArtist || !("name" in track.primaryArtist)) return [];
    const artist = track.primaryArtist as { name?: string; slug?: string };
    return [{
      position: entry.position,
      addedAt: entry.addedAt?.toISOString(),
      track: {
        id: String(track._id),
        slug: String(track.slug),
        title: String(track.title),
        language: String(track.language),
        transliteration: track.transliteration ? String(track.transliteration) : undefined,
        durationSeconds: Number(track.durationSeconds),
        offlineAllowed: track.offlineAllowed === true,
        artworkUrl: track.artworkObjectKey ? `/api/catalog/tracks/${encodeURIComponent(track.slug)}/artwork` : null,
        primaryArtist: { name: artist.name ?? "Unknown artist", slug: artist.slug ?? "" },
      },
    }];
  });
  return {
    id: playlist._id.toString(),
    title: playlist.title,
    description: playlist.description,
    visibility: playlist.visibility,
    revision: playlist.revision,
    createdAt: playlist.createdAt.toISOString(),
    updatedAt: playlist.updatedAt.toISOString(),
    tracks,
  };
}

export async function getPlaylist(userId: string, playlistId: string) {
  const playlist = await loadPlaylist({ playlistId, ownerId: userId });
  if (!playlist) throw new LibraryResourceError(404, "Playlist not found.");
  return serializePlaylist(playlist);
}

export async function getPublicPlaylist(playlistId: string) {
  const playlist = await loadPlaylist({ playlistId, publicOnly: true });
  return playlist ? serializePlaylist(playlist) : null;
}

export async function listPublicPlaylists(page: number, limit: number, query?: string) {
  await connectToDatabase();
  const titleSearch = query ? new RegExp(escapeRegex(query), "i") : undefined;
  const activePlaylistFilter = { $or: [{ moderationStatus: "ACTIVE" }, { moderationStatus: { $exists: false } }] };
  const [result] = await PlaylistModel.aggregate([
    { $match: {
      visibility: "PUBLIC",
      "tracks.0": { $exists: true },
      ...(titleSearch ? {
        $and: [
          { $or: [{ title: titleSearch }, { description: titleSearch }] },
          activePlaylistFilter,
        ],
      } : activePlaylistFilter),
    } },
    {
      $lookup: {
        from: TrackModel.collection.name,
        localField: "tracks.track",
        foreignField: "_id",
        pipeline: [
          { $match: { status: "PUBLISHED" } },
          { $lookup: { from: ArtistModel.collection.name, localField: "primaryArtist", foreignField: "_id", as: "artist" } },
          { $unwind: "$artist" },
          { $match: { "artist.status": "PUBLISHED" } },
          { $set: { albumId: "$album" } },
          {
            $lookup: {
              from: AlbumModel.collection.name,
              let: { albumId: "$album", artistId: "$primaryArtist" },
              pipeline: [{ $match: { $expr: { $and: [
                { $eq: ["$_id", "$$albumId"] },
                { $eq: ["$primaryArtist", "$$artistId"] },
                { $eq: ["$status", "PUBLISHED"] },
              ] } } }],
              as: "album",
            },
          },
          { $unwind: { path: "$album", preserveNullAndEmptyArrays: true } },
          { $match: { $or: [{ albumId: null }, { "album._id": { $exists: true } }] } },
          { $project: { _id: 1, slug: 1, artworkObjectKey: 1 } },
        ],
        as: "publicTracks",
      },
    },
    { $set: { trackCount: { $size: "$publicTracks" } } },
    { $match: { trackCount: { $gt: 0 } } },
    { $sort: { updatedAt: -1, _id: -1 } },
    {
      $facet: {
        items: [
          { $skip: (page - 1) * limit },
          { $limit: limit },
          { $project: {
            _id: 0,
            id: { $toString: "$_id" },
            title: 1,
            description: 1,
            trackCount: 1,
            artworkTracks: { $slice: [{ $filter: { input: "$publicTracks", as: "track", cond: { $ifNull: ["$$track.artworkObjectKey", false] } } }, 3] },
            updatedAt: 1,
          } },
        ],
        total: [{ $count: "value" }],
      },
    },
  ]);
  const total = Number(result?.total?.[0]?.value ?? 0);
  return {
    items: ((result?.items ?? []) as { id: string; title: string; description?: string; trackCount: number; updatedAt: Date; artworkTracks?: { slug: string }[] }[]).map(({ artworkTracks, ...playlist }) => ({ ...playlist, artworkUrls: (artworkTracks ?? []).map((track) => `/api/catalog/tracks/${encodeURIComponent(track.slug)}/artwork`) })),
    page,
    limit,
    total,
    pages: Math.ceil(total / limit),
  };
}

export async function updatePlaylist(userId: string, playlistId: string, input: {
  title?: string;
  description?: string;
  visibility?: "PUBLIC" | "UNLISTED" | "PRIVATE";
}) {
  await connectToDatabase();
  const filter: Record<string, unknown> = { _id: id(playlistId), owner: id(userId) };
  if (input.visibility && input.visibility !== "PRIVATE") {
    filter.$or = [{ moderationStatus: "ACTIVE" }, { moderationStatus: { $exists: false } }];
  }
  const playlist = await PlaylistModel.findOneAndUpdate(
    filter,
    { $set: input, $inc: { revision: 1 } },
    { returnDocument: "after", runValidators: true },
  ).select("title description visibility updatedAt").lean();
  if (!playlist) {
    const owned = await PlaylistModel.findOne({ _id: id(playlistId), owner: id(userId) }).select("+moderationStatus").lean();
    if (owned?.moderationStatus === "HIDDEN" && input.visibility && input.visibility !== "PRIVATE") {
      throw new LibraryResourceError(409, "This playlist has been hidden by moderation and cannot be shared publicly.");
    }
    throw new LibraryResourceError(404, "Playlist not found.");
  }
  return playlist;
}

export async function deletePlaylist(userId: string, playlistId: string) {
  await connectToDatabase();
  const result = await PlaylistModel.deleteOne({ _id: id(playlistId), owner: id(userId) });
  if (!result.deletedCount) throw new LibraryResourceError(404, "Playlist not found.");
}

export async function addPlaylistTrack(userId: string, playlistId: string, trackId: string) {
  await connectToDatabase();
  const playlist = id(playlistId);
  const track = id(trackId);
  const publishedTrack = await TrackModel.exists({ _id: track, status: "PUBLISHED" });
  if (!publishedTrack) throw new LibraryResourceError(404, "Published track not found.");

  const result = await PlaylistModel.updateOne(
    { _id: playlist, owner: id(userId), "tracks.track": { $ne: track } },
    {
      $push: { tracks: { track, position: Date.now(), addedAt: new Date() } },
      $inc: { revision: 1 },
    },
    { runValidators: true },
  );
  if (result.modifiedCount) return { added: true };
  const ownedPlaylist = await PlaylistModel.exists({ _id: playlist, owner: id(userId) });
  if (!ownedPlaylist) throw new LibraryResourceError(404, "Playlist not found.");
  throw new LibraryResourceError(409, "Track is already in this playlist.");
}

export async function removePlaylistTrack(userId: string, playlistId: string, trackId: string) {
  await connectToDatabase();
  const result = await PlaylistModel.updateOne(
    { _id: id(playlistId), owner: id(userId), "tracks.track": id(trackId) },
    { $pull: { tracks: { track: id(trackId) } }, $inc: { revision: 1 } },
  );
  if (result.modifiedCount) return;
  const ownedPlaylist = await PlaylistModel.exists({ _id: id(playlistId), owner: id(userId) });
  if (!ownedPlaylist) throw new LibraryResourceError(404, "Playlist not found.");
  throw new LibraryResourceError(404, "Track is not in this playlist.");
}

export async function reorderPlaylistTracks(userId: string, playlistId: string, trackIds: string[]) {
  await connectToDatabase();
  const playlist = await PlaylistModel.findOne({ _id: id(playlistId), owner: id(userId) })
    .select("tracks revision")
    .lean();
  if (!playlist) throw new LibraryResourceError(404, "Playlist not found.");

  const currentTrackIds = playlist.tracks.map((entry) => entry.track.toString());
  if (!isExactPlaylistOrder(currentTrackIds, trackIds)) {
    throw new LibraryResourceError(409, "Track order must include each playlist track exactly once.");
  }

  const entriesByTrack = new Map<string, PlaylistEntry>(
    playlist.tracks.map((entry) => [entry.track.toString(), entry]),
  );
  const tracks = trackIds.map((trackId, position) => {
    const entry = entriesByTrack.get(trackId.toLowerCase()) ?? entriesByTrack.get(trackId);
    return { track: id(trackId), position, addedAt: entry?.addedAt ?? new Date() };
  });
  const result = await PlaylistModel.updateOne(
    { _id: id(playlistId), owner: id(userId), revision: playlist.revision },
    { $set: { tracks }, $inc: { revision: 1 } },
    { runValidators: true },
  );
  if (!result.modifiedCount) throw new LibraryResourceError(409, "Playlist changed. Reload it and try again.");
  return { reordered: true };
}

export async function startListeningSession(userId: string, trackId: string, sessionId: string) {
  await connectToDatabase();
  const user = id(userId);
  const track = id(trackId);
  const publishedTrack = await TrackModel.exists({ _id: track, status: "PUBLISHED" });
  if (!publishedTrack) throw new LibraryResourceError(404, "Published track not found.");

  await ListeningHistoryModel.updateOne(
    { user, sessionId },
    { $setOnInsert: { user, track, sessionId, playedAt: new Date(), secondsPlayed: 0, completed: false } },
    { upsert: true, setDefaultsOnInsert: true },
  );
  return { sessionId };
}

export async function updateListeningSession(userId: string, sessionId: string, secondsPlayed: number, completed?: boolean) {
  await connectToDatabase();
  const update: Record<string, unknown> = { $max: { secondsPlayed } };
  if (completed) update.$set = { completed: true };
  const result = await ListeningHistoryModel.updateOne(
    { user: id(userId), sessionId },
    update,
  );
  if (!result.matchedCount) throw new LibraryResourceError(404, "Listening session not found.");
}

export async function listListeningHistory(userId: string, page: number, limit: number, query?: string) {
  await connectToDatabase();
  const expression = query ? new RegExp(escapeRegex(query), "i") : undefined;
  const [result] = await ListeningHistoryModel.aggregate([
    { $match: { user: id(userId) } },
    {
      $lookup: {
        from: TrackModel.collection.name,
        localField: "track",
        foreignField: "_id",
        as: "track",
      },
    },
    { $unwind: "$track" },
    { $match: { "track.status": "PUBLISHED" } },
    {
      $lookup: {
        from: ArtistModel.collection.name,
        localField: "track.primaryArtist",
        foreignField: "_id",
        as: "artist",
      },
    },
    { $unwind: "$artist" },
    { $match: { "artist.status": "PUBLISHED" } },
    { $set: { historyAlbumId: "$track.album" } },
    {
      $lookup: {
        from: AlbumModel.collection.name,
        let: { albumId: "$historyAlbumId", artistId: "$track.primaryArtist" },
        pipeline: [{ $match: { $expr: { $and: [
          { $eq: ["$_id", "$$albumId"] },
          { $eq: ["$primaryArtist", "$$artistId"] },
          { $eq: ["$status", "PUBLISHED"] },
        ] } } }],
        as: "historyAlbum",
      },
    },
    { $match: { $or: [{ historyAlbumId: null }, { historyAlbum: { $ne: [] } }] } },
    ...(expression ? [{ $match: { $or: [
      { "track.title": expression },
      { "track.transliteration": expression },
      { "artist.name": expression },
      { "artist.aliases": expression },
    ] } }] : []),
    { $sort: { playedAt: -1, _id: -1 } },
    {
      $facet: {
        items: [
          { $skip: (page - 1) * limit },
          { $limit: limit },
          {
            $project: {
              _id: 1,
              playedAt: 1,
              secondsPlayed: 1,
              completed: 1,
              track: {
                id: { $toString: "$track._id" },
                slug: "$track.slug",
                title: "$track.title",
                language: "$track.language",
                durationSeconds: "$track.durationSeconds",
                offlineAllowed: { $eq: ["$track.offlineAllowed", true] },
                artworkUrl: { $cond: [{ $ifNull: ["$track.artworkObjectKey", false] }, { $concat: ["/api/catalog/tracks/", "$track.slug", "/artwork"] }, null] },
                album: { $cond: [
                  { $gt: [{ $size: "$historyAlbum" }, 0] },
                  { title: { $arrayElemAt: ["$historyAlbum.title", 0] }, slug: { $arrayElemAt: ["$historyAlbum.slug", 0] } },
                  null,
                ] },
                primaryArtist: {
                  name: "$artist.name",
                  slug: "$artist.slug",
                },
              },
            },
          },
        ],
        total: [{ $count: "value" }],
      },
    },
  ]);
  const total = Number(result?.total?.[0]?.value ?? 0);
  return { items: result?.items ?? [], page, limit, total, pages: Math.ceil(total / limit) };
}
