import "server-only";
import { Types } from "mongoose";
import { connectToDatabase } from "@/lib/db/connect";
import { AlbumModel } from "@/models/album";
import { ArtistModel } from "@/models/artist";
import { TrackModel } from "@/models/track";
import { UserPlayerStateModel } from "@/models/user-player-state";
import type { PlayerTrack } from "@/lib/player/types";
import type { PlayerStateInput } from "@/lib/validation/player-state";

export class PlayerStateError extends Error {
  constructor(readonly status: 400 | 409, message: string) {
    super(message);
    this.name = "PlayerStateError";
  }
}

const id = (value: string) => new Types.ObjectId(value);

export async function getPublishedPlayerTracks(trackIds: string[]) {
  await connectToDatabase();
  const uniqueIds = [...new Set(trackIds)].map(id);
  if (!uniqueIds.length) return [] as PlayerTrack[];
  const items = await TrackModel.aggregate([
    { $match: { _id: { $in: uniqueIds }, status: "PUBLISHED" } },
    { $lookup: { from: ArtistModel.collection.name, localField: "primaryArtist", foreignField: "_id", as: "artist" } },
    { $unwind: "$artist" },
    { $match: { "artist.status": "PUBLISHED" } },
    { $lookup: { from: AlbumModel.collection.name, localField: "album", foreignField: "_id", as: "albumDoc" } },
    { $unwind: { path: "$albumDoc", preserveNullAndEmptyArrays: true } },
    { $match: { $or: [{ album: null }, { $and: [{ "albumDoc.status": "PUBLISHED" }, { $expr: { $eq: ["$albumDoc.primaryArtist", "$primaryArtist"] } }] }] } },
    { $project: {
      _id: 0,
      id: { $toString: "$_id" },
      slug: 1,
      title: 1,
      language: 1,
      recordingType: { $ifNull: ["$recordingType", "NASHEED"] },
      durationSeconds: 1,
      offlineAllowed: { $eq: ["$offlineAllowed", true] },
      artworkUrl: { $cond: [{ $ifNull: ["$artworkObjectKey", false] }, { $concat: ["/api/catalog/tracks/", "$slug", "/artwork"] }, null] },
      primaryArtist: { name: "$artist.name", slug: "$artist.slug" },
    } },
  ]);
  return items as PlayerTrack[];
}

export async function loadOwnPlayerState(userId: string) {
  await connectToDatabase();
  const state = await UserPlayerStateModel.findOne({ user: id(userId) }).select("tracks currentIndex positionSeconds volume shuffle repeat updatedAt").lean();
  if (!state) return null;
  const ids = state.tracks.map((trackId) => trackId.toString());
  const tracks = await getPublishedPlayerTracks(ids);
  const trackMap = new Map(tracks.map((track) => [track.id, track]));
  const queue = ids.flatMap((trackId) => trackMap.has(trackId) ? [trackMap.get(trackId)!] : []);
  const currentTrackId = ids[state.currentIndex];
  const currentIsPublic = Boolean(currentTrackId && trackMap.has(currentTrackId));
  const currentIndex = currentIsPublic
    ? ids.slice(0, state.currentIndex).filter((trackId) => trackMap.has(trackId)).length
    : Math.min(queue.length, Math.max(0, state.currentIndex));
  return {
    queue,
    currentIndex: Math.max(0, currentIndex),
    positionSeconds: currentIsPublic ? state.positionSeconds : 0,
    volume: state.volume,
    shuffle: state.shuffle,
    repeat: state.repeat,
    updatedAt: state.updatedAt?.getTime() ?? 0,
  };
}

export async function saveOwnPlayerState(userId: string, input: PlayerStateInput) {
  await connectToDatabase();
  if (input.trackIds.length) {
    const publicTracks = await getPublishedPlayerTracks(input.trackIds);
    const publicIds = new Set(publicTracks.map((track) => track.id));
    if (input.trackIds.some((trackId) => !publicIds.has(trackId))) {
      throw new PlayerStateError(409, "The queue contains a recording that is no longer public. Refresh it before syncing.");
    }
  }
  try {
    const state = await UserPlayerStateModel.findOneAndUpdate(
      { user: id(userId) },
      { $set: {
        tracks: input.trackIds.map(id),
        currentIndex: input.currentIndex,
        positionSeconds: input.positionSeconds,
        volume: input.volume,
        shuffle: input.shuffle,
        repeat: input.repeat,
      }, $setOnInsert: { user: id(userId) } },
      { returnDocument: "after", upsert: true, runValidators: true },
    ).select("updatedAt").lean();
    return { updatedAt: state?.updatedAt?.getTime() ?? Date.now() };
  } catch (error) {
    if (error && typeof error === "object" && "code" in error && error.code === 11000) {
      await UserPlayerStateModel.updateOne({ user: id(userId) }, { $set: {
        tracks: input.trackIds.map(id), currentIndex: input.currentIndex, positionSeconds: input.positionSeconds,
        volume: input.volume, shuffle: input.shuffle, repeat: input.repeat,
      } });
      return { updatedAt: Date.now() };
    }
    throw error;
  }
}
