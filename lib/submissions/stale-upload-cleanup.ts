import "server-only";
import mongoose from "mongoose";
import { randomUUID } from "node:crypto";
import { connectToDatabase } from "@/lib/db/connect";
import { AuditLogModel } from "@/models/audit-log";
import { SubmissionModel } from "@/models/submission";
import { deletePrivateAudioObject } from "@/lib/storage/r2";
import {
  staleSubmissionCleanupBatchSize,
  staleSubmissionCleanupLeaseMs,
  staleSubmissionUploadAgeMs,
  staleSubmissionUploadFilter,
} from "@/lib/submissions/stale-upload-policy";

const expiredUploadNote = "This upload expired before verification. The draft metadata was kept; start a new upload from the upload page.";

export async function cleanupStaleSubmissionUploads(input: { now?: Date; maxItems?: number } = {}) {
  await connectToDatabase();
  const now = input.now ?? new Date();
  const cutoff = new Date(now.getTime() - staleSubmissionUploadAgeMs);
  const leaseExpiredBefore = new Date(now.getTime() - staleSubmissionCleanupLeaseMs);
  const limit = Math.max(1, Math.min(staleSubmissionCleanupBatchSize, Math.floor(input.maxItems ?? staleSubmissionCleanupBatchSize)));
  const candidates = await SubmissionModel.find(staleSubmissionUploadFilter(cutoff, leaseExpiredBefore))
    .select("_id")
    .sort({ createdAt: 1, _id: 1 })
    .limit(limit)
    .lean();

  let cleaned = 0;
  let failed = 0;
  let skipped = 0;
  for (const candidate of candidates) {
    const token = randomUUID();
    const claimed = await SubmissionModel.findOneAndUpdate(
      { _id: candidate._id, ...staleSubmissionUploadFilter(cutoff, leaseExpiredBefore) },
      { $set: { cleanupClaimedAt: now, cleanupClaimToken: token } },
      { returnDocument: "after" },
    ).select("uploader +uploadObjectKey +audioObjectKey +uploadArtworkObjectKey +artworkObjectKey +cleanupClaimToken").lean();
    if (!claimed) {
      skipped += 1;
      continue;
    }

    const storageKeys = [...new Set([claimed.uploadObjectKey, claimed.audioObjectKey, claimed.uploadArtworkObjectKey, claimed.artworkObjectKey].filter((key): key is string => Boolean(key)))];
    const deletionResults = await Promise.allSettled(storageKeys.map((key) => deletePrivateAudioObject(key)));
    if (deletionResults.some((result) => result.status === "rejected")) {
      failed += 1;
      await SubmissionModel.updateOne(
        { _id: claimed._id, cleanupClaimToken: token },
        { $unset: { cleanupClaimedAt: 1, cleanupClaimToken: 1 } },
      ).catch(() => undefined);
      continue;
    }

    const session = await mongoose.startSession();
    try {
      let updated = false;
      await session.withTransaction(async () => {
        const result = await SubmissionModel.findOneAndUpdate(
          { _id: claimed._id, status: "UPLOADING", cleanupClaimToken: token },
          {
            $set: { status: "DRAFT", reviewNote: expiredUploadNote },
            $unset: {
              uploadObjectKey: 1,
              audioObjectKey: 1,
              audioContentType: 1,
              audioSizeBytes: 1,
              durationSeconds: 1,
              artworkObjectKey: 1,
              uploadArtworkObjectKey: 1,
              artworkContentType: 1,
              artworkSizeBytes: 1,
              cleanupClaimedAt: 1,
              cleanupClaimToken: 1,
            },
          },
          { returnDocument: "after", session },
        ).select("_id").lean();
        if (!result) return;
        await AuditLogModel.create([{
          actor: null,
          action: "SUBMISSION_UPLOAD_EXPIRED",
          subjectType: "NasheedSubmission",
          subjectId: claimed._id,
          summary: "An incomplete private upload expired and was returned to draft; stored upload objects were removed.",
        }], { session });
        updated = true;
      });
      if (updated) cleaned += 1;
      else skipped += 1;
    } catch {
      failed += 1;
      await SubmissionModel.updateOne(
        { _id: claimed._id, cleanupClaimToken: token },
        { $unset: { cleanupClaimedAt: 1, cleanupClaimToken: 1 } },
      ).catch(() => undefined);
    } finally {
      await session.endSession();
    }
  }

  return { examined: candidates.length, cleaned, failed, skipped, cutoff };
}
