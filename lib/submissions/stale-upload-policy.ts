export const staleSubmissionUploadAgeMs = 24 * 60 * 60 * 1_000;
export const staleSubmissionCleanupLeaseMs = 60 * 60 * 1_000;
export const staleSubmissionCleanupBatchSize = 50;

export function staleSubmissionUploadFilter(cutoff: Date, leaseExpiredBefore: Date) {
  return {
    status: "UPLOADING" as const,
    $and: [
      {
        $or: [
          { uploadActivityAt: { $lt: cutoff } },
          { $and: [{ uploadActivityAt: { $exists: false } }, { createdAt: { $lt: cutoff } }] },
        ],
      },
      { $or: [{ cleanupClaimedAt: null }, { cleanupClaimedAt: { $lte: leaseExpiredBefore } }] },
    ],
  };
}
