import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import mongoose, { Types } from "mongoose";

const mocks = vi.hoisted(() => ({
  connectToDatabase: vi.fn(),
  submissionFind: vi.fn(),
  submissionFindOneAndUpdate: vi.fn(),
  submissionUpdateOne: vi.fn(),
  auditCreate: vi.fn(),
  deletePrivateAudioObject: vi.fn(),
}));

vi.mock("server-only", () => ({}));
vi.mock("@/lib/db/connect", () => ({ connectToDatabase: mocks.connectToDatabase }));
vi.mock("@/models/submission", () => ({
  SubmissionModel: {
    find: mocks.submissionFind,
    findOneAndUpdate: mocks.submissionFindOneAndUpdate,
    updateOne: mocks.submissionUpdateOne,
  },
}));
vi.mock("@/models/audit-log", () => ({ AuditLogModel: { create: mocks.auditCreate } }));
vi.mock("@/lib/storage/r2", () => ({ deletePrivateAudioObject: mocks.deletePrivateAudioObject }));

import { cleanupStaleSubmissionUploads } from "@/lib/submissions/stale-upload-cleanup";
import { staleSubmissionCleanupLeaseMs, staleSubmissionUploadAgeMs, staleSubmissionUploadFilter } from "@/lib/submissions/stale-upload-policy";

function query(value: unknown) {
  const result = {
    select: vi.fn(() => result),
    sort: vi.fn(() => result),
    limit: vi.fn(() => result),
    lean: vi.fn(async () => value),
  };
  return result;
}

describe("stale submission upload cleanup", () => {
  let session: { withTransaction: ReturnType<typeof vi.fn>; endSession: ReturnType<typeof vi.fn> };
  let startSession: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    vi.resetAllMocks();
    session = {
      withTransaction: vi.fn(async (callback: () => Promise<void>) => callback()),
      endSession: vi.fn(async () => undefined),
    };
    startSession = vi.spyOn(mongoose, "startSession").mockResolvedValue(session as unknown as mongoose.ClientSession);
    mocks.submissionUpdateOne.mockResolvedValue({ modifiedCount: 1 });
    mocks.auditCreate.mockResolvedValue([]);
    mocks.deletePrivateAudioObject.mockResolvedValue(undefined);
  });

  afterEach(() => vi.restoreAllMocks());

  it("uses a 24-hour inactivity cutoff and reclaims interrupted one-hour cleanup claims", () => {
    expect(staleSubmissionUploadAgeMs).toBe(24 * 60 * 60 * 1_000);
    expect(staleSubmissionCleanupLeaseMs).toBe(60 * 60 * 1_000);
    const cutoff = new Date("2026-10-13T03:00:00.000Z");
    expect(staleSubmissionUploadFilter(cutoff, new Date("2026-10-14T02:00:00.000Z"))).toEqual({
      status: "UPLOADING",
      $and: [
        {
          $or: [
            { uploadActivityAt: { $lt: cutoff } },
            { $and: [{ uploadActivityAt: { $exists: false } }, { createdAt: { $lt: cutoff } }] },
          ],
        },
        { $or: [{ cleanupClaimedAt: null }, { cleanupClaimedAt: { $lte: new Date("2026-10-14T02:00:00.000Z") } }] },
      ],
    });
  });

  it("removes private objects, returns the upload metadata to draft, and audits the cleanup", async () => {
    const submissionId = new Types.ObjectId();
    const uploaderId = new Types.ObjectId();
    const claimed = {
      _id: submissionId,
      uploader: uploaderId,
      uploadObjectKey: "upload-staging/user/submission/audio",
      audioObjectKey: undefined,
      uploadArtworkObjectKey: "upload-staging/user/submission/artwork",
      artworkObjectKey: "submissions/user/submission/verified/artwork.png",
    };
    mocks.submissionFind.mockReturnValue(query([{ _id: submissionId }]));
    mocks.submissionFindOneAndUpdate
      .mockReturnValueOnce(query(claimed))
      .mockReturnValueOnce(query({ _id: submissionId }));

    const now = new Date("2026-10-14T03:00:00.000Z");
    const result = await cleanupStaleSubmissionUploads({ now, maxItems: 1 });

    expect(result).toMatchObject({ examined: 1, cleaned: 1, failed: 0, skipped: 0 });
    expect(mocks.deletePrivateAudioObject).toHaveBeenCalledTimes(3);
    expect(mocks.deletePrivateAudioObject).toHaveBeenCalledWith("upload-staging/user/submission/audio");
    expect(mocks.deletePrivateAudioObject).toHaveBeenCalledWith("upload-staging/user/submission/artwork");
    expect(mocks.deletePrivateAudioObject).toHaveBeenCalledWith("submissions/user/submission/verified/artwork.png");
    expect(mocks.submissionFindOneAndUpdate).toHaveBeenCalledTimes(2);
    const [, cleanupUpdate] = mocks.submissionFindOneAndUpdate.mock.calls[1] as [unknown, { $set: Record<string, unknown>; $unset: Record<string, unknown> }];
    expect(cleanupUpdate.$set).toMatchObject({ status: "DRAFT" });
    expect(cleanupUpdate.$set.reviewNote).toMatch(/upload expired/i);
    expect(cleanupUpdate.$unset).toHaveProperty("uploadObjectKey");
    expect(cleanupUpdate.$unset).toHaveProperty("uploadArtworkObjectKey");
    expect(cleanupUpdate.$unset).toHaveProperty("artworkObjectKey");
    expect(cleanupUpdate.$unset).toHaveProperty("cleanupClaimToken");
    expect(mocks.auditCreate).toHaveBeenCalledWith([
      expect.objectContaining({ actor: null, action: "SUBMISSION_UPLOAD_EXPIRED", subjectId: submissionId }),
    ], { session });
    expect(session.endSession).toHaveBeenCalledOnce();
    expect(startSession).toHaveBeenCalledOnce();
  });

  it("leaves a stale submission retryable when any private-object deletion fails", async () => {
    const submissionId = new Types.ObjectId();
    const claimed = { _id: submissionId, uploadObjectKey: "upload-staging/user/submission/audio" };
    mocks.submissionFind.mockReturnValue(query([{ _id: submissionId }]));
    mocks.submissionFindOneAndUpdate.mockReturnValueOnce(query(claimed));
    mocks.deletePrivateAudioObject.mockRejectedValue(new Error("storage unavailable"));

    const result = await cleanupStaleSubmissionUploads({ now: new Date("2026-10-14T03:00:00.000Z") });

    expect(result).toMatchObject({ examined: 1, cleaned: 0, failed: 1, skipped: 0 });
    expect(mocks.submissionUpdateOne).toHaveBeenCalledWith(
      expect.objectContaining({ _id: submissionId, cleanupClaimToken: expect.any(String) }),
      { $unset: { cleanupClaimedAt: 1, cleanupClaimToken: 1 } },
    );
    expect(mocks.auditCreate).not.toHaveBeenCalled();
    expect(startSession).not.toHaveBeenCalled();
  });

  it("does not open transactions when there are no stale candidates", async () => {
    mocks.submissionFind.mockReturnValue(query([]));

    const result = await cleanupStaleSubmissionUploads({ now: new Date("2026-10-14T03:00:00.000Z") });

    expect(result).toMatchObject({ examined: 0, cleaned: 0, failed: 0, skipped: 0 });
    expect(startSession).not.toHaveBeenCalled();
    expect(mocks.deletePrivateAudioObject).not.toHaveBeenCalled();
  });
});
