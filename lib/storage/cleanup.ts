import "server-only";
import type { ClientSession } from "mongoose";
import { TrackModel } from "@/models/track";
import { SubmissionModel } from "@/models/submission";
import { ArtistModel } from "@/models/artist";
import { AlbumModel } from "@/models/album";
import { PlaylistModel } from "@/models/playlist";
import { StorageCleanupModel } from "@/models/storage-cleanup";
import { connectToDatabase } from "@/lib/db/connect";
import { deletePrivateAudioObject } from "@/lib/storage/r2";

/** Store cleanup tasks inside the same transaction as the database deletion. */
export async function enqueueStorageCleanup(keys: string[], session: ClientSession) {
  const unique = [...new Set(keys.filter(Boolean))];
  if (!unique.length) return;
  await StorageCleanupModel.insertMany(unique.map(key => ({ key, notBefore: new Date(key.startsWith("upload-staging/") ? Date.now() + 15 * 60_000 : Date.now()) })), { session });
}

async function referenced(key: string) {
  const [track, submission, artist, album, playlist] = await Promise.all([
    TrackModel.exists({ $or: [{ mediaObjectKey: key }, { artworkObjectKey: key }] }),
    SubmissionModel.exists({ $or: [{ audioObjectKey: key }, { artworkObjectKey: key }, { uploadObjectKey: key }, { uploadArtworkObjectKey: key }] }),
    ArtistModel.exists({ artworkObjectKey: key }), AlbumModel.exists({ artworkObjectKey: key }), PlaylistModel.exists({ artworkObjectKey: key }),
  ]);
  return Boolean(track || submission || artist || album || playlist);
}

/** Retryable and idempotent: leave failed tasks in MongoDB for the next maintenance run. */
export async function processStorageCleanup(limit = 25) {
  await connectToDatabase();
  const tasks = await StorageCleanupModel.find({ notBefore: { $lte: new Date() } }).select("+key attempts").sort({ notBefore: 1, _id: 1 }).limit(Math.max(1, Math.min(limit, 25))).lean();
  let deleted = 0, retained = 0, failed = 0;
  for (const task of tasks) {
    try {
      if (await referenced(task.key)) retained++;
      else { await deletePrivateAudioObject(task.key); deleted++; }
      await StorageCleanupModel.deleteOne({ _id: task._id });
    } catch {
      failed++;
      await StorageCleanupModel.updateOne({ _id: task._id }, { $inc: { attempts: 1 }, $set: { notBefore: new Date(Date.now() + 60 * 60_000) } });
    }
  }
  return { deleted, retained, failed };
}
