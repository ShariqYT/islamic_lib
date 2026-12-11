import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import mongoose, { Types } from "mongoose";

const mocks = vi.hoisted(() => ({
  connectToDatabase: vi.fn(),
  submissionFindById: vi.fn(),
  submissionUpdateOne: vi.fn(),
  submissionDeleteOne: vi.fn(),
  submissionExists: vi.fn(),
  trackExists: vi.fn(),
  notificationUpdateOne: vi.fn(),
  notificationDeleteMany: vi.fn(),
  auditCreate: vi.fn(),
  deletePrivateAudioObject: vi.fn(),
}));

vi.mock("server-only", () => ({}));
vi.mock("@/lib/db/connect", () => ({ connectToDatabase: mocks.connectToDatabase }));
vi.mock("@/models/submission", () => ({
  SubmissionModel: {
    findById: mocks.submissionFindById,
    updateOne: mocks.submissionUpdateOne,
    deleteOne: mocks.submissionDeleteOne,
    exists: mocks.submissionExists,
  },
}));
vi.mock("@/models/track", () => ({ TrackModel: { exists: mocks.trackExists } }));
vi.mock("@/models/notification", () => ({ NotificationModel: { updateOne: mocks.notificationUpdateOne, deleteMany: mocks.notificationDeleteMany } }));
vi.mock("@/models/audit-log", () => ({ AuditLogModel: { create: mocks.auditCreate } }));
vi.mock("@/models/album", () => ({ AlbumModel: { exists: vi.fn(async () => null) } }));
vi.mock("@/models/artist", () => ({ ArtistModel: { exists: vi.fn(async () => null) } }));
vi.mock("@/models/playlist", () => ({ PlaylistModel: { exists: vi.fn(async () => null) } }));
vi.mock("@/models/lyric", () => ({ LyricModel: {} }));
vi.mock("@/models/user", () => ({ UserModel: {} }));
vi.mock("@/lib/auth/rate-limit", () => ({ consumeAuthAttempt: vi.fn() }));
vi.mock("@/lib/config/r2", () => ({ getR2Environment: vi.fn() }));
vi.mock("@/lib/storage/r2", () => ({
  copyPrivateAudioObject: vi.fn(),
  createPrivateAudioReadUrl: vi.fn(async () => "https://r2.example/preview"),
  createPrivateAudioUploadUrl: vi.fn(),
  deletePrivateAudioObject: mocks.deletePrivateAudioObject,
  verifyPrivateArtworkUpload: vi.fn(),
  verifyPrivateAudioUpload: vi.fn(),
}));

import { deleteSubmissionAsAdmin, refineSubmission, reviewSubmission } from "@/lib/submissions/service";
import { validateMediaUpload } from "@/lib/admin/media";

function query(value: unknown) {
  const result = { select: vi.fn(() => result), session: vi.fn(() => result), lean: vi.fn(async () => value) };
  return result;
}

describe("administrator submission editing and storage cleanup", () => {
  const reviewerId = new Types.ObjectId();
  const submissionId = new Types.ObjectId();
  const uploaderId = new Types.ObjectId();

  beforeEach(() => {
    vi.resetAllMocks();
    const session = { withTransaction: vi.fn(async (callback: () => Promise<void>) => callback()), endSession: vi.fn(async () => undefined) };
    vi.spyOn(mongoose, "startSession").mockResolvedValue(session as unknown as mongoose.ClientSession);
    mocks.auditCreate.mockResolvedValue([]);
    mocks.notificationUpdateOne.mockResolvedValue({});
    mocks.notificationDeleteMany.mockResolvedValue({});
    mocks.deletePrivateAudioObject.mockResolvedValue(undefined);
    mocks.trackExists.mockResolvedValue(null);
    mocks.submissionExists.mockResolvedValue(null);
  });

  afterEach(() => vi.restoreAllMocks());

  it("deletes the audio, cover art and staging files from R2 when a submission is rejected", async () => {
    mocks.submissionFindById.mockReturnValue(query({
      _id: submissionId,
      uploader: uploaderId,
      title: "Moonrise",
      status: "IN_REVIEW",
      reviewer: reviewerId,
      audioObjectKey: "submissions/u/s/verified/audio.audio",
      artworkObjectKey: "submissions/u/s/verified/art.jpg",
      uploadObjectKey: "upload-staging/u/s/audio",
    }));
    mocks.submissionUpdateOne.mockResolvedValue({ modifiedCount: 1, matchedCount: 1 });

    const result = await reviewSubmission({
      submissionId: submissionId.toString(),
      reviewerId: reviewerId.toString(),
      reviewerRole: "ADMIN",
      decision: { action: "reject", reviewNote: "The recording does not meet the guidelines." },
    });

    expect(result).toMatchObject({ status: "REJECTED", storageCleanupFailures: 0 });
    const [, update] = mocks.submissionUpdateOne.mock.calls[0];
    expect(update.$unset).toEqual({ audioObjectKey: "", artworkObjectKey: "", uploadObjectKey: "", uploadArtworkObjectKey: "" });
    expect(mocks.deletePrivateAudioObject.mock.calls.map(([key]) => key).sort()).toEqual([
      "submissions/u/s/verified/art.jpg",
      "submissions/u/s/verified/audio.audio",
      "upload-staging/u/s/audio",
    ]);
  });

  it("keeps files that a catalog track still uses", async () => {
    mocks.submissionFindById.mockReturnValue(query({
      _id: submissionId, uploader: uploaderId, title: "Moonrise", status: "IN_REVIEW", reviewer: reviewerId,
      audioObjectKey: "shared/audio.mp3",
    }));
    mocks.submissionUpdateOne.mockResolvedValue({ modifiedCount: 1, matchedCount: 1 });
    mocks.trackExists.mockResolvedValue({ _id: new Types.ObjectId() });
    await reviewSubmission({ submissionId: submissionId.toString(), reviewerId: reviewerId.toString(), reviewerRole: "MODERATOR", decision: { action: "reject", reviewNote: "Duplicate of an existing recording." } });
    expect(mocks.deletePrivateAudioObject).not.toHaveBeenCalled();
  });

  it("lets reviewers clear optional text so it is really removed", async () => {
    mocks.submissionFindById.mockReturnValue(query({ status: "PENDING", reviewer: null }));
    mocks.submissionUpdateOne.mockResolvedValue({ matchedCount: 1, modifiedCount: 1 });
    const result = await refineSubmission({
      submissionId: submissionId.toString(),
      reviewerId: reviewerId.toString(),
      reviewerRole: "MODERATOR",
      changes: { title: "Moonrise (Live)", description: "", credits: "", lyrics: "", translationLanguage: "", offlinePermissionDeclaration: false },
    });
    expect(result).toEqual({ changed: true });
    const [, update] = mocks.submissionUpdateOne.mock.calls[0];
    expect(update.$set).toEqual({ title: "Moonrise (Live)", offlinePermissionDeclaration: false });
    expect(update.$unset).toEqual({ description: "", credits: "", lyrics: "", translationLanguage: "" });
    expect(mocks.auditCreate.mock.calls[0][0][0]).toMatchObject({ action: "SUBMISSION_UPDATED" });
  });

  it("allows administrators to edit a submission another reviewer claimed, but not moderators", async () => {
    mocks.submissionFindById.mockReturnValue(query({ status: "IN_REVIEW", reviewer: new Types.ObjectId() }));
    mocks.submissionUpdateOne.mockResolvedValue({ matchedCount: 1, modifiedCount: 1 });
    await expect(refineSubmission({ submissionId: submissionId.toString(), reviewerId: reviewerId.toString(), reviewerRole: "MODERATOR", changes: { title: "New" } }))
      .rejects.toMatchObject({ status: 409 });
    await expect(refineSubmission({ submissionId: submissionId.toString(), reviewerId: reviewerId.toString(), reviewerRole: "ADMIN", changes: { title: "New" } }))
      .resolves.toEqual({ changed: true });
  });

  it("refuses to edit decided submissions", async () => {
    mocks.submissionFindById.mockReturnValue(query({ status: "APPROVED", reviewer: reviewerId }));
    await expect(refineSubmission({ submissionId: submissionId.toString(), reviewerId: reviewerId.toString(), reviewerRole: "SUPER_ADMIN", changes: { title: "New" } }))
      .rejects.toMatchObject({ status: 409 });
  });

  it("permanently deletes an unpublished submission together with its files", async () => {
    mocks.submissionFindById.mockReturnValue(query({
      _id: submissionId, title: "Spam upload", status: "CHANGES_REQUESTED", publishedTrack: null,
      audioObjectKey: "submissions/a.audio", artworkObjectKey: "submissions/a.png",
    }));
    mocks.submissionDeleteOne.mockResolvedValue({ deletedCount: 1 });
    const result = await deleteSubmissionAsAdmin({ submissionId: submissionId.toString(), actorId: reviewerId.toString() });
    expect(result).toEqual({ deleted: true, title: "Spam upload", cleanupFailures: 0 });
    expect(mocks.deletePrivateAudioObject).toHaveBeenCalledWith("submissions/a.audio");
    expect(mocks.deletePrivateAudioObject).toHaveBeenCalledWith("submissions/a.png");
    expect(mocks.auditCreate.mock.calls[0][0][0]).toMatchObject({ action: "SUBMISSION_DELETED" });
  });

  it("keeps submissions that produced a catalog recording", async () => {
    mocks.submissionFindById.mockReturnValue(query({ _id: submissionId, title: "Published", status: "APPROVED", publishedTrack: new Types.ObjectId() }));
    await expect(deleteSubmissionAsAdmin({ submissionId: submissionId.toString(), actorId: reviewerId.toString() })).rejects.toMatchObject({ status: 409 });
    expect(mocks.deletePrivateAudioObject).not.toHaveBeenCalled();
  });

  it("validates replacement files before issuing upload links", () => {
    expect(validateMediaUpload("artwork", "image/png", 2_048)).toBe("image/png");
    expect(() => validateMediaUpload("artwork", "image/gif", 2_048)).toThrow(/JPEG, PNG, or WebP/);
    expect(() => validateMediaUpload("artwork", "image/jpeg", 6 * 1024 * 1024)).toThrow(/5 MB/);
    expect(validateMediaUpload("audio", "audio/mpeg", 3_000_000)).toBe("audio/mpeg");
    expect(() => validateMediaUpload("audio", "video/mp4", 3_000_000)).toThrow();
  });
});
