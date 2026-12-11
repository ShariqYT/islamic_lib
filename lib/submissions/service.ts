import { canCancelDirectReview } from "@/lib/submissions/direct-upload-policy";
import "server-only";
import { normalizeMoods } from "@/lib/catalog/sound";
import mongoose, { Types } from "mongoose";
import { randomUUID } from "node:crypto";
import { AuditLogModel } from "@/models/audit-log";
import { AlbumModel } from "@/models/album";
import { ArtistModel } from "@/models/artist";
import { LyricModel } from "@/models/lyric";
import { NotificationModel } from "@/models/notification";
import { SubmissionModel, type SubmissionStatus } from "@/models/submission";
import { TrackModel } from "@/models/track";
import { UserModel } from "@/models/user";
import { connectToDatabase } from "@/lib/db/connect";
import { consumeAuthAttempt } from "@/lib/auth/rate-limit";
import { getR2Environment } from "@/lib/config/r2";
import { queueBulkNotification } from "@/lib/email/bulk-notifications";
import { parseSubmissionLyrics } from "@/lib/lyrics/parse-submission";
import {
  copyPrivateAudioObject,
  createPrivateAudioReadUrl,
  createPrivateAudioUploadUrl,
  deletePrivateAudioObject,
  verifyPrivateArtworkUpload,
  verifyPrivateAudioUpload,
} from "@/lib/storage/r2";
import { deleteUnreferencedObjects, editableSubmissionStatuses } from "@/lib/admin/media";
import { hasPermission } from "@/lib/auth/permissions";
import { hasSupportedArtworkSignature, hasSupportedAudioSignature, type SubmissionUpload } from "@/lib/validation/submission";
import { escapeRegex } from "@/lib/validation/catalog";
import { canUploaderCancelSubmission, transitionSubmission } from "@/lib/submissions/transitions";
import type { UserRole } from "@/models/user";
import type { SubmissionRefineInput, SubmissionReviewInput } from "@/lib/validation/submission-review";

export class SubmissionResourceError extends Error {
  constructor(readonly status: 400 | 403 | 404 | 409 | 429, message: string) {
    super(message);
    this.name = "SubmissionResourceError";
  }
}

export async function listMySubmissions(userId: string, page = 1, limit = 25, statuses?: readonly SubmissionStatus[]) {
  await connectToDatabase();
  const uploader = objectId(userId);
  const filter = { uploader, ...(statuses?.length ? { status: { $in: [...statuses] } } : {}) };
  const [items, total, statusGroups] = await Promise.all([
    SubmissionModel.find(filter)
      .select("title artistName albumTitle language status reviewNote reviewedAt createdAt updatedAt publishedTrack")
      .populate({ path: "publishedTrack", select: "slug status", model: TrackModel })
      .sort({ createdAt: -1, _id: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    SubmissionModel.countDocuments(filter),
    SubmissionModel.aggregate<{ _id: SubmissionStatus; count: number }>([
      { $match: { uploader } },
      { $group: { _id: "$status", count: { $sum: 1 } } },
    ]),
  ]);
  const counts = Object.fromEntries(statusGroups.map(({ _id, count }) => [_id, count])) as Partial<Record<SubmissionStatus, number>>;
  return {
    items: items.map((item) => {
      const published = item.publishedTrack as unknown as { slug?: string; status?: string } | null | undefined;
      return {
        ...item,
        publishedTrack: published && typeof published === "object" && "slug" in published && published.slug
          ? { slug: published.slug, status: published.status ?? "" }
          : null,
      };
    }),
    page,
    limit,
    total,
    pages: Math.ceil(total / limit),
    counts,
  };
}

function objectId(value: string) {
  return new Types.ObjectId(value);
}

export async function startSubmission(input: {
  userId: string;
  request: Request;
  data: SubmissionUpload;
  adminDirect?: boolean;
  creatorBulk?: boolean;
  submissionId?: string;
}) {
  getR2Environment();
  const allowed = await consumeAuthAttempt({
    purpose: input.adminDirect ? "admin-bulk-upload" : input.creatorBulk ? "creator-bulk-upload" : "submission",
    email: input.userId,
    request: input.request,
    limit: input.adminDirect ? 150 : input.creatorBulk ? 30 : 5,
    windowSeconds: 60 * 60,
  });
  if (!allowed) throw new SubmissionResourceError(429, "Upload limit reached. Try again later.");

  const submissionId = input.submissionId ? objectId(input.submissionId) : new Types.ObjectId();
  const uploader = objectId(input.userId);
  const uploadObjectKey = `upload-staging/${input.userId}/${submissionId.toString()}/audio`;
  const uploadArtworkObjectKey = input.data.artwork
    ? `upload-staging/${input.userId}/${submissionId.toString()}/artwork`
    : undefined;
  const uploadUrl = await createPrivateAudioUploadUrl({
    key: uploadObjectKey,
    contentType: input.data.audio.contentType,
    contentLength: input.data.audio.sizeBytes,
  });
  const artworkUploadUrl = uploadArtworkObjectKey && input.data.artwork
    ? await createPrivateAudioUploadUrl({
      key: uploadArtworkObjectKey,
      contentType: input.data.artwork.contentType,
      contentLength: input.data.artwork.sizeBytes,
    })
    : undefined;

  await connectToDatabase();
  const session = await mongoose.startSession();
  try {
    await session.withTransaction(async () => {
      await SubmissionModel.create([{
        _id: submissionId,
        uploader,
        adminDirect: input.adminDirect === true,
        title: input.data.title,
        artistName: input.data.artistName,
        albumTitle: input.data.albumTitle,
        language: input.data.language,
        transliteration: input.data.transliteration,
        description: input.data.description,
        credits: input.data.credits,
        lyrics: input.data.lyrics,
        translation: input.data.translation,
        translationLanguage: input.data.translationLanguage,
        recordingType: input.data.recordingType,
        instrumentation: input.data.instrumentation ?? null,
        moods: normalizeMoods(input.data.moods),
        uploadObjectKey,
        uploadArtworkObjectKey,
        uploadActivityAt: new Date(),
        offlinePermissionDeclaration: input.data.offlinePermissionDeclaration,
        downloadPermissionDeclaration: input.data.downloadPermissionDeclaration,
        audioContentType: input.data.audio.contentType,
        audioSizeBytes: input.data.audio.sizeBytes,
        artworkContentType: input.data.artwork?.contentType,
        artworkSizeBytes: input.data.artwork?.sizeBytes,
        rightsDeclaration: true,
        status: "UPLOADING",
      }], { session });
      await AuditLogModel.create([{
        actor: uploader,
        action: "SUBMISSION_CREATED",
        subjectType: "NasheedSubmission",
        subjectId: submissionId,
        summary: "A private nasheed submission was created for upload.",
      }], { session });
    });
  } finally {
    await session.endSession();
  }

  return { submissionId: submissionId.toString(), uploadUrl, artworkUploadUrl, expiresInSeconds: 600 };
}

export async function refreshSubmissionUploadUrl(userId: string, submissionId: string) {
  await connectToDatabase();
  const submission = await SubmissionModel.findOneAndUpdate({
    _id: objectId(submissionId),
    uploader: objectId(userId),
    status: "UPLOADING",
    cleanupClaimToken: { $exists: false },
  }, { $set: { uploadActivityAt: new Date() } }, { returnDocument: "after" })
    .select("+uploadObjectKey +uploadArtworkObjectKey +audioContentType +audioSizeBytes +artworkContentType +artworkSizeBytes")
    .lean();
  if (!submission?.uploadObjectKey || !submission.audioContentType || !submission.audioSizeBytes) {
    throw new SubmissionResourceError(404, "Uploadable submission not found.");
  }
  const uploadUrl = await createPrivateAudioUploadUrl({
    key: submission.uploadObjectKey,
    contentType: submission.audioContentType,
    contentLength: submission.audioSizeBytes,
  });
  const artworkUploadUrl = submission.uploadArtworkObjectKey && submission.artworkContentType && submission.artworkSizeBytes
    ? await createPrivateAudioUploadUrl({
      key: submission.uploadArtworkObjectKey,
      contentType: submission.artworkContentType,
      contentLength: submission.artworkSizeBytes,
    })
    : undefined;
  return { uploadUrl, artworkUploadUrl, expiresInSeconds: 600 };
}

async function ensureReviewNotifications(input: {
  session: mongoose.ClientSession;
  submissionId: Types.ObjectId;
  uploader: Types.ObjectId;
  title: string;
  artistName: string;
  emailBatchId?: string;
}) {
  const reviewers = await UserModel.find({
    role: { $in: ["MODERATOR", "ADMIN", "SUPER_ADMIN"] },
    status: "ACTIVE",
    emailVerifiedAt: { $type: "date" },
  }).select("_id").session(input.session).lean();
  const recipients = [
    { id: input.uploader, kind: "SUBMISSION_RECEIVED" as const, title: "Submission received", body: "Your audio was verified and is waiting for review.", path: "/my-submissions" },
    ...reviewers.map(({ _id }) => ({
      id: _id,
      kind: "SUBMISSION_REVIEW" as const,
      title: "Nasheed ready for review",
      body: `“${input.title}” is waiting in the review queue.`,
      path: "/admin/submissions",
    })),
  ];

  for (const { id, kind, title, body, path } of recipients) {
    // An uploader who is also a reviewer needs both distinct notification categories.
    const dedupeKey = `submission:${input.submissionId.toString()}:pending:${id.toString()}${kind === "SUBMISSION_REVIEW" && id.equals(input.uploader) ? ":review" : ""}`;
    const notification = await NotificationModel.updateOne(
      { user: id, dedupeKey },
      { $setOnInsert: { user: id, kind, title, body, actionPath: path, dedupeKey, inAppHidden: Boolean(input.emailBatchId), emailState: input.emailBatchId ? "NOT_QUEUED" : "QUEUED", emailNextAttemptAt: new Date() } },
      { upsert: true, session: input.session },
    );
    if (input.emailBatchId && notification.upsertedCount) await queueBulkNotification({ owner: input.uploader, batchId: input.emailBatchId, recipient: id, kind,
      title: kind === "SUBMISSION_RECEIVED" ? "Bulk submissions received" : "Bulk submissions ready for review",
      body: kind === "SUBMISSION_RECEIVED" ? "These recordings were verified and are waiting for review." : "These recordings are waiting in the review queue.",
      actionPath: path, submissionId: input.submissionId, submissionTitle: input.title, artistName: input.artistName, session: input.session });
  }
}

export async function completeSubmissionUpload(userId: string, submissionId: string, emailBatchId?: string) {
  await connectToDatabase();
  const filter = { _id: objectId(submissionId), uploader: objectId(userId), cleanupClaimToken: { $exists: false } };
  const submission = await SubmissionModel.findOne(filter)
    .select("uploader title artistName status +adminDirect +uploadObjectKey +audioObjectKey +audioContentType +audioSizeBytes +durationSeconds +uploadArtworkObjectKey +artworkContentType +artworkSizeBytes +artworkObjectKey")
    .lean();
  if (!submission) throw new SubmissionResourceError(404, "Submission not found.");
  if (submission.status !== "UPLOADING" && submission.status !== "PENDING") {
    throw new SubmissionResourceError(409, "This submission cannot be completed in its current state.");
  }
  if (
    !submission.audioContentType ||
    !submission.audioSizeBytes ||
    (submission.status === "PENDING" && (!submission.audioObjectKey || (submission.artworkContentType && !submission.artworkObjectKey)))
  ) throw new SubmissionResourceError(409, "The upload is not ready to verify.");
  if (submission.status === "UPLOADING" && Boolean(submission.artworkContentType || submission.artworkSizeBytes || submission.uploadArtworkObjectKey) &&
    (!submission.artworkContentType || !submission.artworkSizeBytes || !submission.uploadArtworkObjectKey)) {
    throw new SubmissionResourceError(409, "The optional artwork upload is incomplete.");
  }

  let durationSeconds = submission.durationSeconds;
  let copiedAudioObjectKey: string | undefined;
  let copiedArtworkObjectKey: string | undefined;
  if (submission.status === "UPLOADING") {
    if (!submission.uploadObjectKey) throw new SubmissionResourceError(409, "The upload is not ready to verify.");
    copiedAudioObjectKey = `submissions/${userId}/${submissionId}/verified/${randomUUID()}.audio`;
    try {
      await copyPrivateAudioObject(submission.uploadObjectKey, copiedAudioObjectKey);
      durationSeconds = await verifyPrivateAudioUpload({
        key: copiedAudioObjectKey,
        contentType: submission.audioContentType,
        contentLength: submission.audioSizeBytes,
        signatureCheck: (bytes) => hasSupportedAudioSignature(
          submission.audioContentType as Parameters<typeof hasSupportedAudioSignature>[0],
          bytes,
        ),
      });
      if (submission.uploadArtworkObjectKey && submission.artworkContentType && submission.artworkSizeBytes) {
        const artworkExtension = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" }[submission.artworkContentType as "image/jpeg" | "image/png" | "image/webp"];
        copiedArtworkObjectKey = `submissions/${userId}/${submissionId}/verified/${randomUUID()}.${artworkExtension}`;
        await copyPrivateAudioObject(submission.uploadArtworkObjectKey, copiedArtworkObjectKey);
        await verifyPrivateArtworkUpload({
          key: copiedArtworkObjectKey,
          contentType: submission.artworkContentType,
          contentLength: submission.artworkSizeBytes,
          signatureCheck: (bytes) => hasSupportedArtworkSignature(
            submission.artworkContentType as Parameters<typeof hasSupportedArtworkSignature>[0],
            bytes,
          ),
        });
      }
    } catch (error) {
      await Promise.allSettled([copiedAudioObjectKey, copiedArtworkObjectKey]
        .filter((key): key is string => Boolean(key))
        .map((key) => deletePrivateAudioObject(key)));
      throw error;
    }
  }
  if (!durationSeconds) {
    await Promise.allSettled([copiedAudioObjectKey, copiedArtworkObjectKey]
      .filter((key): key is string => Boolean(key))
      .map((key) => deletePrivateAudioObject(key)));
    throw new SubmissionResourceError(409, "Verified audio duration is missing.");
  }

  const session = await mongoose.startSession();
  let resultStatus: string = "PENDING";
  let committedVerifiedObject = false;
  try {
    await session.withTransaction(async () => {
      const changed = await SubmissionModel.findOneAndUpdate(
        { ...filter, status: "UPLOADING" },
        { $set: {
          status: "PENDING",
          durationSeconds,
          audioObjectKey: copiedAudioObjectKey,
          ...(copiedArtworkObjectKey ? { artworkObjectKey: copiedArtworkObjectKey } : {}),
        } },
        { returnDocument: "after", session },
      ).select("uploader title").lean();
      if (!changed) {
        const current = await SubmissionModel.findOne(filter).select("uploader title status").session(session).lean();
        if (current?.status !== "PENDING") {
          resultStatus = "CONFLICT";
          return;
        }
      } else {
        committedVerifiedObject = true;
        await AuditLogModel.create([{
          actor: objectId(userId),
          action: "SUBMISSION_SUBMITTED",
          subjectType: "NasheedSubmission",
          subjectId: objectId(submissionId),
          summary: "A verified private audio upload was sent for review.",
        }], { session });
      }

      if (!submission.adminDirect) await ensureReviewNotifications({
        session,
        submissionId: objectId(submissionId),
        uploader: submission.uploader,
        title: submission.title,
        artistName: submission.artistName,
        emailBatchId,
      });
    });
  } catch (error) {
    await Promise.allSettled([copiedAudioObjectKey, copiedArtworkObjectKey]
      .filter((key): key is string => Boolean(key))
      .map((key) => deletePrivateAudioObject(key)));
    throw error;
  } finally {
    await session.endSession();
  }
  if (!committedVerifiedObject) await Promise.allSettled([copiedAudioObjectKey, copiedArtworkObjectKey]
    .filter((key): key is string => Boolean(key))
    .map((key) => deletePrivateAudioObject(key)));
  if (resultStatus === "CONFLICT") throw new SubmissionResourceError(409, "Submission state changed. Reload and try again.");
  if (committedVerifiedObject) {
    const stagingKeys = [submission.uploadObjectKey, submission.uploadArtworkObjectKey]
      .filter((key): key is string => Boolean(key));
    await Promise.allSettled(stagingKeys.map((key) => deletePrivateAudioObject(key)));
  }
  return { submissionId, status: "PENDING" as const };
}

export async function cancelOwnSubmission(userId: string, submissionId: string, options?: { directReview?: boolean }) {
  await connectToDatabase();
  const submissionObjectId = objectId(submissionId);
  const uploader = objectId(userId);
  const session = await mongoose.startSession();
  let storageKeys: string[] = [];

  try {
    await session.withTransaction(async () => {
      const submission = await SubmissionModel.findOne({ _id: submissionObjectId, uploader })
        .select("status reviewer +adminDirect +uploadObjectKey +audioObjectKey +uploadArtworkObjectKey +artworkObjectKey")
        .session(session)
        .lean();
      if (!submission) throw new SubmissionResourceError(404, "Submission not found.");
      const ownDirectReview = canCancelDirectReview({ enabled: options?.directReview, adminDirect: submission.adminDirect, status: submission.status, reviewerId: submission.reviewer?.toString(), uploaderId: userId });
      if (!canUploaderCancelSubmission(submission.status) && !ownDirectReview) {
        throw new SubmissionResourceError(409, "A submission can only be withdrawn while it is a draft, uploading, or waiting for review.");
      }

      const removed = await SubmissionModel.deleteOne({
        _id: submissionObjectId,
        uploader,
        status: submission.status,
      }, { session });
      if (removed.deletedCount !== 1) throw new SubmissionResourceError(409, "The submission changed during withdrawal. Reload and retry.");

      await NotificationModel.deleteMany({ dedupeKey: { $regex: `^submission:${submissionObjectId.toString()}:` } }, { session });
      await AuditLogModel.create([{
        actor: uploader,
        action: "SUBMISSION_CANCELLED",
        subjectType: "NasheedSubmission",
        subjectId: submissionObjectId,
        summary: ownDirectReview ? "The administrator withdrew their own direct upload during review." : "The uploader withdrew the submission before a reviewer started work.",
      }], { session });

      storageKeys = [submission.uploadObjectKey, submission.audioObjectKey, submission.uploadArtworkObjectKey, submission.artworkObjectKey]
        .filter((key): key is string => Boolean(key));
    });
  } finally {
    await session.endSession();
  }

  let cleanupFailures = 0;
  const uniqueKeys = [...new Set(storageKeys)];
  for (let offset = 0; offset < uniqueKeys.length; offset += 25) {
    const results = await Promise.allSettled(uniqueKeys.slice(offset, offset + 25).map((key) => deletePrivateAudioObject(key)));
    cleanupFailures += results.filter((result) => result.status === "rejected").length;
  }
  return { cancelled: true, cleanupFailures };
}

function normalizeEntityName(value: string) {
  return value.normalize("NFKC").trim().toLocaleLowerCase().replace(/\s+/g, " ");
}

function slugBase(value: string) {
  return value.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-+|-+$/g, "") || "nasheed";
}

async function findOrCreateArtist(input: {
  name: string;
  creatorId: Types.ObjectId;
  session: mongoose.ClientSession;
}) {
  const normalizedName = normalizeEntityName(input.name);
  const existing = await ArtistModel.findOne({
    $or: [
      { normalizedName },
      { name: new RegExp(`^${escapeRegex(input.name.trim())}$`, "i") },
    ],
  }).session(input.session);
  if (existing) {
    if (existing.status === "PUBLISHED") return existing;
    throw new SubmissionResourceError(409, "This artist already exists but is not published. Ask an administrator to resolve the catalog entry.");
  }

  const artistId = new Types.ObjectId();
  const slug = `${slugBase(input.name).slice(0, 125)}-${artistId.toString().slice(-10)}`;
  const [artist] = await ArtistModel.create([{
    _id: artistId,
    name: input.name.trim(),
    normalizedName,
    slug,
    createdBy: input.creatorId,
    status: "PUBLISHED",
  }], { session: input.session });
  return artist;
}

async function findOrCreateAlbum(input: {
  title: string;
  artistId: Types.ObjectId;
  creatorId: Types.ObjectId;
  session: mongoose.ClientSession;
}) {
  const normalizedTitle = normalizeEntityName(input.title);
  const existing = await AlbumModel.findOne({
    primaryArtist: input.artistId,
    $or: [
      { normalizedTitle },
      { title: new RegExp(`^${escapeRegex(input.title.trim())}$`, "i") },
    ],
  }).session(input.session);
  if (existing) {
    if (existing.status === "PUBLISHED") return existing;
    throw new SubmissionResourceError(409, "This album already exists but is not published. Ask an administrator to resolve the catalog entry.");
  }

  const albumId = new Types.ObjectId();
  const slug = `${slugBase(input.title).slice(0, 187)}-${albumId.toString().slice(-10)}`;
  const [album] = await AlbumModel.create([{
    _id: albumId,
    title: input.title.trim(),
    normalizedTitle,
    slug,
    primaryArtist: input.artistId,
    createdBy: input.creatorId,
    status: "PUBLISHED",
  }], { session: input.session });
  return album;
}

async function ensureDecisionNotification(input: {
  session: mongoose.ClientSession;
  submissionId: Types.ObjectId;
  uploader: Types.ObjectId;
  status: "APPROVED" | "REJECTED" | "CHANGES_REQUESTED";
  note?: string;
  emailBatchId?: string;
  batchOwner?: Types.ObjectId;
  submissionTitle: string;
  artistName: string;
}) {
  const content = {
    APPROVED: { kind: "SUBMISSION_APPROVED" as const, title: "Nasheed approved", body: "Your nasheed has been approved and added to the catalog." },
    REJECTED: { kind: "SUBMISSION_REJECTED" as const, title: "Submission update", body: input.note ?? "Your nasheed submission was not approved." },
    CHANGES_REQUESTED: { kind: "CHANGES_REQUESTED" as const, title: "Changes requested", body: input.note ?? "The review team requested changes to your submission." },
  }[input.status];
  const dedupeKey = `submission:${input.submissionId.toString()}:${input.status.toLowerCase()}`;
  await NotificationModel.updateOne(
    { user: input.uploader, dedupeKey },
    { $setOnInsert: { user: input.uploader, ...content, actionPath: "/my-submissions", dedupeKey, inAppHidden: Boolean(input.emailBatchId), emailState: input.emailBatchId ? "NOT_QUEUED" : "QUEUED", emailNextAttemptAt: new Date() } },
    { upsert: true, session: input.session },
  );
  if (input.emailBatchId && input.batchOwner) await queueBulkNotification({ owner: input.batchOwner, batchId: input.emailBatchId, recipient: input.uploader, kind: content.kind,
    title: "Bulk submissions approved", body: "These recordings were approved and added to the catalog.", actionPath: "/my-submissions",
    submissionId: input.submissionId, submissionTitle: input.submissionTitle, artistName: input.artistName, session: input.session });
}

export async function reviewSubmission(input: {
  submissionId: string;
  reviewerId: string;
  reviewerRole: UserRole;
  decision: SubmissionReviewInput;
  emailBatchId?: string;
}) {
  await connectToDatabase();
  const submissionObjectId = objectId(input.submissionId);
  const reviewer = objectId(input.reviewerId);
  const session = await mongoose.startSession();
  let outcome: { status: string; trackId?: string; trackSlug?: string; storageCleanupFailures?: number } = { status: "IN_REVIEW" };
  let rejectedStorageKeys: Array<string | undefined> = [];

  try {
    await session.withTransaction(async () => {
      rejectedStorageKeys = [];
      const submission = await SubmissionModel.findById(submissionObjectId)
        .select("uploader title artistName albumTitle language transliteration description credits lyrics translation translationLanguage recordingType rightsDeclaration offlinePermissionDeclaration downloadPermissionDeclaration instrumentation moods status reviewer +adminDirect +audioObjectKey +artworkObjectKey +uploadObjectKey +uploadArtworkObjectKey +durationSeconds")
        .session(session)
        .lean();
      if (!submission) throw new SubmissionResourceError(404, "Submission not found.");

      if (input.decision.action === "start") {
        if (submission.status === "IN_REVIEW" && submission.reviewer?.toString() === reviewer.toString()) {
          outcome = { status: "IN_REVIEW" };
          return;
        }
        const transition = transitionSubmission({
          from: submission.status,
          to: "IN_REVIEW",
          actorRole: input.reviewerRole,
          isUploader: submission.uploader.toString() === reviewer.toString(),
        });
        if (!transition.ok) throw transitionError(transition.reason);
        const changed = await SubmissionModel.updateOne(
          { _id: submissionObjectId, status: "PENDING" },
          { $set: { status: "IN_REVIEW", reviewer } },
          { session },
        );
        if (!changed.modifiedCount) throw new SubmissionResourceError(409, "Another reviewer started this submission. Reload the queue.");
        await AuditLogModel.create([{
          actor: reviewer,
          action: "SUBMISSION_REVIEWED",
          subjectType: "NasheedSubmission",
          subjectId: submissionObjectId,
          summary: "A reviewer started a private submission review.",
        }], { session });
        outcome = { status: "IN_REVIEW" };
        return;
      }

      if (submission.status !== "IN_REVIEW" || submission.reviewer?.toString() !== reviewer.toString()) {
        throw new SubmissionResourceError(409, "Start this review before recording a decision.");
      }

      const nextStatus: "APPROVED" | "REJECTED" | "CHANGES_REQUESTED" =
        input.decision.action === "approve" ? "APPROVED"
          : input.decision.action === "reject" ? "REJECTED"
            : input.decision.action === "request_changes" ? "CHANGES_REQUESTED"
              : (() => { throw new SubmissionResourceError(400, "Invalid review action."); })();
      const reviewNote = "reviewNote" in input.decision ? input.decision.reviewNote : undefined;
      const transition = transitionSubmission({
        from: submission.status,
        to: nextStatus,
        actorRole: input.reviewerRole,
        isUploader: false,
        reviewNote,
      });
      if (!transition.ok) throw transitionError(transition.reason);

      let publishedTrack: { _id: Types.ObjectId; slug: string } | undefined;
      let artistId: Types.ObjectId | undefined;
      if (nextStatus === "APPROVED") {
        if (!submission.audioObjectKey || !submission.durationSeconds || !submission.rightsDeclaration) {
          throw new SubmissionResourceError(409, "Verified audio, duration, and rights declaration are required for publication.");
        }
        const artist = await findOrCreateArtist({ name: submission.artistName, creatorId: submission.uploader, session });
        artistId = artist._id;
        const album = submission.albumTitle?.trim()
          ? await findOrCreateAlbum({ title: submission.albumTitle, artistId, creatorId: submission.uploader, session })
          : undefined;
        const trackId = new Types.ObjectId();
        const slug = `${slugBase(submission.title).slice(0, 187)}-${trackId.toString().slice(-10)}`;
        const [track] = await TrackModel.create([{
          _id: trackId,
          title: submission.title,
          slug,
          primaryArtist: artistId,
          album: album?._id ?? null,
          language: submission.language,
          transliteration: submission.transliteration,
          description: submission.description,
          credits: submission.credits,
          durationSeconds: submission.durationSeconds,
          releaseDate: new Date(),
          mediaObjectKey: submission.audioObjectKey,
          artworkObjectKey: submission.artworkObjectKey,
          status: "PUBLISHED",
          rightsDeclaredBy: submission.uploader,
          rightsDeclaration: true,
          offlineAllowed: submission.offlinePermissionDeclaration === true,
          downloadAllowed: submission.downloadPermissionDeclaration === true,
          recordingType: submission.recordingType ?? "NASHEED",
          instrumentation: submission.instrumentation ?? null,
          moods: normalizeMoods(submission.moods),
        }], { session });
        if (submission.lyrics?.trim() || submission.translation?.trim()) {
          const parsedLyrics = parseSubmissionLyrics(submission.lyrics, submission.translation, submission.durationSeconds);
          await LyricModel.create([{
            track: track._id,
            language: submission.language,
            translationLanguage: submission.translationLanguage,
            lines: parsedLyrics.lines,
            unsyncedText: parsedLyrics.unsyncedText,
            unsyncedTranslation: parsedLyrics.unsyncedTranslation,
            status: "PUBLISHED",
            submittedBy: submission.uploader,
          }], { session });
        }
        publishedTrack = { _id: track._id, slug: track.slug };
      }

      const update: Record<string, unknown> = {
        status: nextStatus,
        reviewer,
        reviewedAt: new Date(),
        reviewNote: transition.reviewNote,
      };
      if (artistId) update.artist = artistId;
      if (publishedTrack) update.publishedTrack = publishedTrack._id;
      // A rejected recording never reaches the catalog: forget its private files so they can be purged from storage.
      const unset = nextStatus === "REJECTED"
        ? { audioObjectKey: "", artworkObjectKey: "", uploadObjectKey: "", uploadArtworkObjectKey: "" }
        : undefined;
      if (nextStatus === "REJECTED") {
        rejectedStorageKeys = [submission.audioObjectKey, submission.artworkObjectKey, submission.uploadObjectKey, submission.uploadArtworkObjectKey];
      }
      const changed = await SubmissionModel.updateOne(
        { _id: submissionObjectId, status: "IN_REVIEW", reviewer },
        { $set: update, ...(unset ? { $unset: unset } : {}) },
        { session },
      );
      if (!changed.modifiedCount) throw new SubmissionResourceError(409, "Submission changed while the decision was being saved.");

      if (!submission.adminDirect) await ensureDecisionNotification({
        session,
        submissionId: submissionObjectId,
        uploader: submission.uploader,
        status: nextStatus as "APPROVED" | "REJECTED" | "CHANGES_REQUESTED",
        note: transition.reviewNote,
        emailBatchId: input.decision.action === "approve" ? input.emailBatchId : undefined,
        batchOwner: reviewer,
        submissionTitle: submission.title,
        artistName: submission.artistName,
      });
      await AuditLogModel.create([{
        actor: reviewer,
        action: "SUBMISSION_REVIEWED",
        subjectType: "NasheedSubmission",
        subjectId: submissionObjectId,
        summary: `Submission review recorded as ${nextStatus}${transition.reviewNote ? `: ${transition.reviewNote}` : "."}`,
      }], { session });
      if (publishedTrack) {
        await AuditLogModel.create([{
          actor: reviewer,
          action: "TRACK_CREATED",
          subjectType: "Track",
          subjectId: publishedTrack._id,
          summary: submission.adminDirect ? "A track record was created from a direct administrator upload." : "A track record was created from an approved submission.",
        }], { session });
        await AuditLogModel.create([{
          actor: reviewer,
          action: "TRACK_PUBLISHED",
          subjectType: "Track",
          subjectId: publishedTrack._id,
          summary: submission.adminDirect ? "An administrator published a verified upload to the public catalog." : "A reviewed track was published to the public catalog.",
        }], { session });
      }
      outcome = {
        status: nextStatus,
        ...(publishedTrack ? { trackId: publishedTrack._id.toString(), trackSlug: publishedTrack.slug } : {}),
      };
    });
  } finally {
    await session.endSession();
  }
  if (outcome.status === "REJECTED" && rejectedStorageKeys.some(Boolean)) {
    // Delete the audio and cover art from R2 once the decision is committed.
    outcome = { ...outcome, storageCleanupFailures: await deleteUnreferencedObjects(rejectedStorageKeys) };
  }
  return outcome;
}

/**
 * Reviewers can correct every detail of a submission until it is decided: while it waits, while they
 * (or, for administrators, anyone) review it, and while the uploader is asked for changes.
 */
function assertRefinable(submission: { status: SubmissionStatus; reviewer?: Types.ObjectId | null }, reviewerId: string, reviewerRole: UserRole) {
  if (!editableSubmissionStatuses.includes(submission.status)) {
    throw new SubmissionResourceError(409, "Only submissions that are waiting, in review, or awaiting changes can be edited. Edit approved recordings in the catalog.");
  }
  if (submission.status === "IN_REVIEW" && submission.reviewer && submission.reviewer.toString() !== reviewerId && !hasPermission(reviewerRole, "catalog:manage")) {
    throw new SubmissionResourceError(409, "Another reviewer is working on this submission.");
  }
}

export async function getSubmissionRefinement(input: { submissionId: string; reviewerId: string; reviewerRole: UserRole }) {
  await connectToDatabase();
  const submission = await SubmissionModel.findById(objectId(input.submissionId))
    .select("title artistName albumTitle language transliteration description credits recordingType status reviewer offlinePermissionDeclaration downloadPermissionDeclaration instrumentation moods lyricsAutoGeneratedAt +lyrics +translation +translationLanguage +artworkObjectKey +durationSeconds")
    .lean();
  if (!submission) throw new SubmissionResourceError(404, "Submission not found.");
  assertRefinable(submission, input.reviewerId, input.reviewerRole);
  const artworkUrl = submission.artworkObjectKey ? await createPrivateAudioReadUrl(submission.artworkObjectKey, 300).catch(() => null) : null;
  return {
    title: submission.title,
    artistName: submission.artistName,
    albumTitle: submission.albumTitle ?? "",
    language: submission.language,
    transliteration: submission.transliteration ?? "",
    description: submission.description ?? "",
    credits: submission.credits ?? "",
    lyrics: submission.lyrics ?? "",
    translation: submission.translation ?? "",
    translationLanguage: submission.translationLanguage ?? "",
    recordingType: submission.recordingType ?? "NASHEED",
    offlinePermissionDeclaration: submission.offlinePermissionDeclaration === true,
    downloadPermissionDeclaration: submission.downloadPermissionDeclaration === true,
    instrumentation: submission.instrumentation ?? "",
    moods: normalizeMoods(submission.moods),
    artworkUrl,
    hasArtwork: Boolean(submission.artworkObjectKey),
    durationSeconds: submission.durationSeconds ?? null,
    lyricsAutoGeneratedAt: submission.lyricsAutoGeneratedAt?.toISOString() ?? null,
  };
}

const clearableRefineFields = new Set(["albumTitle", "transliteration", "description", "credits", "lyrics", "translation", "translationLanguage", "instrumentation"]);

export async function refineSubmission(input: {
  submissionId: string;
  reviewerId: string;
  reviewerRole: UserRole;
  changes: SubmissionRefineInput;
}) {
  await connectToDatabase();
  const submissionId = objectId(input.submissionId);
  const reviewer = objectId(input.reviewerId);
  const session = await mongoose.startSession();
  let changed = false;

  try {
    await session.withTransaction(async () => {
      const submission = await SubmissionModel.findById(submissionId)
        .select("status reviewer")
        .session(session)
        .lean();
      if (!submission) throw new SubmissionResourceError(404, "Submission not found.");
      assertRefinable(submission, input.reviewerId, input.reviewerRole);

      // Empty optional fields are removed rather than stored as blank strings, so clearing text really clears it.
      const set: Record<string, unknown> = {};
      const unset: Record<string, ""> = {};
      for (const [key, value] of Object.entries(input.changes)) {
        if (value === undefined) continue;
        if (value === "" && clearableRefineFields.has(key)) unset[key] = "";
        else set[key] = key === "moods" ? normalizeMoods(value) : value;
      }
      const update: Record<string, unknown> = {};
      if (Object.keys(set).length) update.$set = set;
      if (Object.keys(unset).length) update.$unset = unset;
      if (!Object.keys(update).length) return;
      const result = await SubmissionModel.updateOne(
        { _id: submissionId, status: submission.status },
        update,
        { session },
      );
      if (!result.matchedCount) throw new SubmissionResourceError(409, "This submission changed during the update. Reload and retry.");
      changed = result.modifiedCount > 0;
      if (changed) {
        const fields = [...Object.keys(set), ...Object.keys(unset).map((key) => `${key} (cleared)`)];
        await AuditLogModel.create([{
          actor: reviewer,
          action: "SUBMISSION_UPDATED",
          subjectType: "NasheedSubmission",
          subjectId: submissionId,
          summary: `A reviewer edited the submission: ${fields.join(", ")}.`.slice(0, 4_000),
        }], { session });
      }
    });
    return { changed };
  } finally {
    await session.endSession();
  }
}

/**
 * Permanently deletes a submission that never became a catalog recording, including its audio and cover
 * art in R2. Approved submissions stay as provenance for their published track.
 */
export async function deleteSubmissionAsAdmin(input: { submissionId: string; actorId: string }) {
  await connectToDatabase();
  const submissionId = objectId(input.submissionId);
  const actor = objectId(input.actorId);
  const session = await mongoose.startSession();
  let storageKeys: Array<string | undefined> = [];
  let title = "";

  try {
    await session.withTransaction(async () => {
      const submission = await SubmissionModel.findById(submissionId)
        .select("title status publishedTrack +audioObjectKey +artworkObjectKey +uploadObjectKey +uploadArtworkObjectKey")
        .session(session)
        .lean();
      if (!submission) throw new SubmissionResourceError(404, "Submission not found.");
      if (submission.publishedTrack) {
        throw new SubmissionResourceError(409, "This submission is linked to a catalog recording. Delete or edit the recording from the catalog instead.");
      }
      if (submission.status === "UPLOADING") throw new SubmissionResourceError(409, "This upload is still in progress. Try again once it finishes or expires.");
      title = submission.title;
      storageKeys = [submission.audioObjectKey, submission.artworkObjectKey, submission.uploadObjectKey, submission.uploadArtworkObjectKey];
      const removed = await SubmissionModel.deleteOne({ _id: submissionId, status: submission.status }, { session });
      if (removed.deletedCount !== 1) throw new SubmissionResourceError(409, "The submission changed during deletion. Reload and retry.");
      await NotificationModel.deleteMany({ dedupeKey: { $regex: `^submission:${submissionId.toString()}:` } }, { session });
      await AuditLogModel.create([{
        actor,
        action: "SUBMISSION_DELETED",
        subjectType: "NasheedSubmission",
        subjectId: submissionId,
        summary: `An administrator permanently deleted the submission “${submission.title}” (${submission.status}) and its files.`,
      }], { session });
    });
  } finally {
    await session.endSession();
  }
  const cleanupFailures = await deleteUnreferencedObjects(storageKeys);
  return { deleted: true, title, cleanupFailures };
}

export const reviewListStatuses = ["PENDING", "IN_REVIEW", "CHANGES_REQUESTED", "REJECTED", "APPROVED"] as const;

/** Paginated review queue and decision history with optional title/artist/uploader search. */
export async function listSubmissionsForReview(input: { status: (typeof reviewListStatuses)[number]; page: number; limit: number; q?: string }) {
  await connectToDatabase();
  const filter: Record<string, unknown> = { status: input.status };
  if (input.q?.trim()) {
    const pattern = new RegExp(escapeRegex(input.q.trim()), "i");
    filter.$or = [{ title: pattern }, { artistName: pattern }, { albumTitle: pattern }];
  }
  const decided = input.status === "APPROVED" || input.status === "REJECTED" || input.status === "CHANGES_REQUESTED";
  const [items, total, statusGroups] = await Promise.all([
    SubmissionModel.find(filter)
      .select("title artistName albumTitle language transliteration description credits recordingType status offlinePermissionDeclaration downloadPermissionDeclaration uploader reviewer reviewNote reviewedAt publishedTrack +durationSeconds +artworkObjectKey createdAt updatedAt")
      .populate("uploader", "name email")
      .populate("reviewer", "name")
      .populate({ path: "publishedTrack", select: "slug status title", model: TrackModel })
      .sort(decided ? { reviewedAt: -1, _id: -1 } : { createdAt: 1, _id: 1 })
      .skip((input.page - 1) * input.limit)
      .limit(input.limit)
      .lean(),
    SubmissionModel.countDocuments(filter),
    SubmissionModel.aggregate<{ _id: SubmissionStatus; count: number }>([
      { $match: { status: { $in: [...reviewListStatuses] } } },
      { $group: { _id: "$status", count: { $sum: 1 } } },
    ]),
  ]);
  const counts = Object.fromEntries(reviewListStatuses.map((status) => [status, 0])) as Record<(typeof reviewListStatuses)[number], number>;
  for (const group of statusGroups) if (group._id in counts) counts[group._id as keyof typeof counts] = group.count;
  return {
    items: items.map((item) => {
      const { artworkObjectKey, publishedTrack, ...rest } = item as typeof item & { artworkObjectKey?: string };
      const published = publishedTrack as unknown as { _id?: Types.ObjectId; slug?: string; status?: string; title?: string } | null | undefined;
      return {
        ...rest,
        hasArtwork: Boolean(artworkObjectKey),
        publishedTrack: published && typeof published === "object" && "slug" in published && published.slug
          ? { id: published._id?.toString() ?? "", slug: published.slug, status: published.status ?? "", title: published.title ?? "" }
          : null,
      };
    }),
    page: input.page,
    limit: input.limit,
    total,
    pages: Math.max(1, Math.ceil(total / input.limit)),
    counts,
  };
}

function transitionError(reason: "FORBIDDEN" | "INVALID_TRANSITION" | "REVIEW_NOTE_REQUIRED") {
  if (reason === "FORBIDDEN") return new SubmissionResourceError(403, "You cannot make this review decision.");
  if (reason === "REVIEW_NOTE_REQUIRED") return new SubmissionResourceError(400, "Provide a review note of at least 10 characters.");
  return new SubmissionResourceError(409, "This submission cannot move to that review state.");
}
