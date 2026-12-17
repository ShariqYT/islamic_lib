import "server-only";
import { randomUUID } from "node:crypto";
import mongoose, { Types } from "mongoose";
import { connectToDatabase } from "@/lib/db/connect";
import { AuditLogModel } from "@/models/audit-log";
import { SubmissionModel, type SubmissionStatus } from "@/models/submission";
import { TrackModel } from "@/models/track";
import { ArtistModel } from "@/models/artist";
import { AlbumModel } from "@/models/album";
import { PlaylistModel } from "@/models/playlist";
import {
  copyPrivateAudioObject,
  createPrivateAudioReadUrl,
  createPrivateAudioUploadUrl,
  deletePrivateAudioObject,
  verifyPrivateArtworkUpload,
  verifyPrivateAudioUpload,
} from "@/lib/storage/r2";
import {
  artworkContentTypes,
  audioContentTypes,
  hasSupportedArtworkSignature,
  hasSupportedAudioSignature,
  maxSubmissionArtworkBytes,
  maxSubmissionAudioBytes,
} from "@/lib/validation/submission";

export type MediaSubject = "submissions" | "tracks";
export type MediaKind = "artwork" | "audio";
type ArtworkType = (typeof artworkContentTypes)[number];
type AudioType = (typeof audioContentTypes)[number];

export class AdminMediaError extends Error {
  constructor(readonly status: 400 | 404 | 409, message: string) {
    super(message);
    this.name = "AdminMediaError";
  }
}

const extensions: Record<ArtworkType | AudioType, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "audio/aac": "aac",
  "audio/flac": "flac",
  "audio/mp4": "m4a",
  "audio/mpeg": "mp3",
  "audio/ogg": "ogg",
  "audio/wav": "wav",
  "audio/webm": "webm",
};

/** Submissions whose files reviewers may still change. Approved recordings are edited through the catalog. */
export const editableSubmissionStatuses: readonly SubmissionStatus[] = ["PENDING", "IN_REVIEW", "CHANGES_REQUESTED"];

function stagingPrefix(actorId: string, subject: MediaSubject, id: string) {
  return `admin-staging/${actorId}/${subject}/${id}/`;
}

export function validateMediaUpload(kind: MediaKind, contentType: string, sizeBytes: number) {
  if (kind === "artwork") {
    if (!(artworkContentTypes as readonly string[]).includes(contentType)) throw new AdminMediaError(400, "Use a JPEG, PNG, or WebP image.");
    if (sizeBytes < 8 || sizeBytes > maxSubmissionArtworkBytes) throw new AdminMediaError(400, "Artwork must be smaller than 5 MB.");
    return contentType as ArtworkType;
  }
  if (!(audioContentTypes as readonly string[]).includes(contentType)) throw new AdminMediaError(400, "Use an MP3, M4A, AAC, FLAC, OGG, WAV, or WebM audio file.");
  if (sizeBytes < 8_192 || sizeBytes > maxSubmissionAudioBytes) throw new AdminMediaError(400, "Audio must be between 8 KB and 100 MB.");
  return contentType as AudioType;
}

async function assertSubjectEditable(subject: MediaSubject, id: Types.ObjectId) {
  if (subject === "tracks") {
    const track = await TrackModel.findById(id).select("status").lean();
    if (!track) throw new AdminMediaError(404, "Track not found.");
    if (track.status === "TAKEN_DOWN") throw new AdminMediaError(409, "Recordings taken down after a rights report cannot be changed here.");
    return;
  }
  const submission = await SubmissionModel.findById(id).select("status").lean();
  if (!submission) throw new AdminMediaError(404, "Submission not found.");
  if (!editableSubmissionStatuses.includes(submission.status)) {
    throw new AdminMediaError(409, "Only submissions waiting for review, in review, or with requested changes can be edited. Edit approved recordings in the catalog.");
  }
}

/** Issues a short-lived upload URL for replacement artwork or audio in an administrator's staging area. */
export async function createAdminMediaUpload(input: {
  subject: MediaSubject;
  id: string;
  kind: MediaKind;
  contentType: string;
  sizeBytes: number;
  actorId: string;
}) {
  const contentType = validateMediaUpload(input.kind, input.contentType, input.sizeBytes);
  await connectToDatabase();
  await assertSubjectEditable(input.subject, new Types.ObjectId(input.id));
  const stagingKey = `${stagingPrefix(input.actorId, input.subject, input.id)}${randomUUID()}.${extensions[contentType]}`;
  const uploadUrl = await createPrivateAudioUploadUrl({ key: stagingKey, contentType, contentLength: input.sizeBytes });
  return { uploadUrl, stagingKey, expiresInSeconds: 600 };
}

/** True when another catalog or submission record still points at this storage object. */
export async function isStorageKeyReferenced(key: string, exclude?: { subject: MediaSubject; id: Types.ObjectId }) {
  const trackFilter: Record<string, unknown> = { $or: [{ mediaObjectKey: key }, { artworkObjectKey: key }] };
  const submissionFilter: Record<string, unknown> = { $or: [{ audioObjectKey: key }, { artworkObjectKey: key }, { uploadObjectKey: key }, { uploadArtworkObjectKey: key }] };
  if (exclude?.subject === "tracks") trackFilter._id = { $ne: exclude.id };
  if (exclude?.subject === "submissions") submissionFilter._id = { $ne: exclude.id };
  const [track, submission, artist, album, playlist] = await Promise.all([TrackModel.exists(trackFilter), SubmissionModel.exists(submissionFilter), ArtistModel.exists({ artworkObjectKey: key }), AlbumModel.exists({ artworkObjectKey: key }), PlaylistModel.exists({ artworkObjectKey: key })]);
  return Boolean(track || submission || artist || album || playlist);
}

/** Deletes storage objects that no record references any more. Returns how many deletions failed. */
export async function deleteUnreferencedObjects(keys: Array<string | null | undefined>, exclude?: { subject: MediaSubject; id: Types.ObjectId }) {
  const unique = [...new Set(keys.filter((key): key is string => Boolean(key)))];
  let failures = 0;
  for (const key of unique) {
    try {
      if (await isStorageKeyReferenced(key, exclude)) continue;
      await deletePrivateAudioObject(key);
    } catch {
      failures += 1;
    }
  }
  return failures;
}

/** Verifies an uploaded replacement, swaps it onto the record, and removes the previous file from storage. */
export async function applyAdminMediaUpload(input: {
  subject: MediaSubject;
  id: string;
  kind: MediaKind;
  stagingKey: string;
  contentType: string;
  sizeBytes: number;
  actorId: string;
}) {
  const contentType = validateMediaUpload(input.kind, input.contentType, input.sizeBytes);
  const prefix = stagingPrefix(input.actorId, input.subject, input.id);
  if (!input.stagingKey.startsWith(prefix) || input.stagingKey.includes("..") || input.stagingKey.length > 400) {
    throw new AdminMediaError(400, "The uploaded file could not be matched to this record.");
  }
  await connectToDatabase();
  const id = new Types.ObjectId(input.id);
  const actor = new Types.ObjectId(input.actorId);
  await assertSubjectEditable(input.subject, id);

  const verifiedKey = input.subject === "tracks"
    ? `catalog/tracks/${input.id}/${input.kind}-${randomUUID()}.${extensions[contentType]}`
    : `submissions/admin/${input.id}/verified/${randomUUID()}.${extensions[contentType]}`;
  let durationSeconds: number | undefined;
  try {
    await copyPrivateAudioObject(input.stagingKey, verifiedKey);
    if (input.kind === "audio") {
      durationSeconds = await verifyPrivateAudioUpload({
        key: verifiedKey,
        contentType,
        contentLength: input.sizeBytes,
        signatureCheck: (bytes) => hasSupportedAudioSignature(contentType as AudioType, bytes),
      });
    } else {
      await verifyPrivateArtworkUpload({
        key: verifiedKey,
        contentType,
        contentLength: input.sizeBytes,
        signatureCheck: (bytes) => hasSupportedArtworkSignature(contentType as ArtworkType, bytes),
      });
    }
  } catch (error) {
    await Promise.allSettled([deletePrivateAudioObject(verifiedKey), deletePrivateAudioObject(input.stagingKey)]);
    throw error;
  }

  const session = await mongoose.startSession();
  let previousKey: string | undefined;
  let committed = false;
  try {
    await session.withTransaction(async () => {
      if (input.subject === "tracks") {
        const track = await TrackModel.findById(id).select("status +mediaObjectKey +artworkObjectKey").session(session).lean();
        if (!track || track.status === "TAKEN_DOWN") throw new AdminMediaError(409, "This track changed while the file was uploading. Reload and retry.");
        previousKey = input.kind === "audio" ? track.mediaObjectKey : track.artworkObjectKey;
        const set = input.kind === "audio" ? { mediaObjectKey: verifiedKey, durationSeconds } : { artworkObjectKey: verifiedKey };
        await TrackModel.updateOne({ _id: id }, { $set: set }, { session });
        await AuditLogModel.create([{
          actor,
          action: "TRACK_MEDIA_UPDATED",
          subjectType: "Track",
          subjectId: id,
          summary: input.kind === "audio" ? `Track audio replaced by an administrator (${durationSeconds}s).` : "Track cover art replaced by an administrator.",
        }], { session });
      } else {
        const submission = await SubmissionModel.findById(id).select("status +audioObjectKey +artworkObjectKey").session(session).lean();
        if (!submission || !editableSubmissionStatuses.includes(submission.status)) throw new AdminMediaError(409, "This submission changed while the file was uploading. Reload and retry.");
        previousKey = input.kind === "audio" ? submission.audioObjectKey : submission.artworkObjectKey;
        const set = input.kind === "audio"
          ? { audioObjectKey: verifiedKey, durationSeconds, audioContentType: contentType, audioSizeBytes: input.sizeBytes }
          : { artworkObjectKey: verifiedKey, artworkContentType: contentType, artworkSizeBytes: input.sizeBytes };
        await SubmissionModel.updateOne({ _id: id }, { $set: set }, { session });
        await AuditLogModel.create([{
          actor,
          action: "SUBMISSION_MEDIA_UPDATED",
          subjectType: "NasheedSubmission",
          subjectId: id,
          summary: input.kind === "audio" ? `Submission audio replaced by a reviewer (${durationSeconds}s).` : "Submission cover art replaced by a reviewer.",
        }], { session });
      }
      committed = true;
    });
  } catch (error) {
    await Promise.allSettled([deletePrivateAudioObject(verifiedKey)]);
    throw error;
  } finally {
    await session.endSession();
    await Promise.allSettled([deletePrivateAudioObject(input.stagingKey)]);
  }
  const cleanupFailures = committed ? await deleteUnreferencedObjects([previousKey], { subject: input.subject, id }) : 0;
  const previewUrl = await createPrivateAudioReadUrl(verifiedKey, 300).catch(() => null);
  return { updated: true, kind: input.kind, durationSeconds, previewUrl, cleanupFailures };
}

/** Removes cover art from a record and deletes the image from storage when nothing else uses it. */
export async function removeAdminArtwork(input: { subject: MediaSubject; id: string; actorId: string }) {
  await connectToDatabase();
  const id = new Types.ObjectId(input.id);
  const actor = new Types.ObjectId(input.actorId);
  await assertSubjectEditable(input.subject, id);
  const session = await mongoose.startSession();
  let previousKey: string | undefined;
  try {
    await session.withTransaction(async () => {
      if (input.subject === "tracks") {
        const track = await TrackModel.findById(id).select("+artworkObjectKey").session(session).lean();
        if (!track) throw new AdminMediaError(404, "Track not found.");
        previousKey = track.artworkObjectKey;
        if (!previousKey) return;
        await TrackModel.updateOne({ _id: id }, { $unset: { artworkObjectKey: "" } }, { session });
        await AuditLogModel.create([{ actor, action: "TRACK_MEDIA_UPDATED", subjectType: "Track", subjectId: id, summary: "Track cover art removed by an administrator." }], { session });
      } else {
        const submission = await SubmissionModel.findById(id).select("+artworkObjectKey").session(session).lean();
        if (!submission) throw new AdminMediaError(404, "Submission not found.");
        previousKey = submission.artworkObjectKey;
        if (!previousKey) return;
        await SubmissionModel.updateOne({ _id: id }, { $unset: { artworkObjectKey: "", artworkContentType: "", artworkSizeBytes: "" } }, { session });
        await AuditLogModel.create([{ actor, action: "SUBMISSION_MEDIA_UPDATED", subjectType: "NasheedSubmission", subjectId: id, summary: "Submission cover art removed by a reviewer." }], { session });
      }
    });
  } finally {
    await session.endSession();
  }
  const cleanupFailures = await deleteUnreferencedObjects([previousKey], { subject: input.subject, id });
  return { removed: Boolean(previousKey), cleanupFailures };
}
