import "server-only";
import mongoose, { Types } from "mongoose";
import { verifyPassword } from "@/lib/auth/password";
import { connectToDatabase } from "@/lib/db/connect";
import { AlbumFavoriteModel } from "@/models/album-favorite";
import { AuditLogModel } from "@/models/audit-log";
import { CopyrightEmailOutboxModel } from "@/models/copyright-email-outbox";
import { CopyrightReportModel } from "@/models/copyright-report";
import { CreatorProfileModel } from "@/models/creator-profile";
import { FavoriteModel } from "@/models/favorite";
import { FollowModel } from "@/models/follow";
import { ListeningHistoryModel } from "@/models/listening-history";
import { NotificationModel } from "@/models/notification";
import { PlaylistModel } from "@/models/playlist";
import { ReminderModel } from "@/models/reminder";
import { PushSubscriptionModel } from "@/models/push-subscription";
import { SubmissionModel, type SubmissionStatus } from "@/models/submission";
import { UserModel } from "@/models/user";
import { UserPlayerStateModel } from "@/models/user-player-state";
import { UserDesktopSyncModel } from "@/models/user-desktop-sync";
import { deletePrivateAudioObject } from "@/lib/storage/r2";
import { acquireAdminUserMutationLock, ensureAdminUserMutationLock } from "@/models/admin-user-mutation-lock";

const removableSubmissionStatuses: SubmissionStatus[] = ["DRAFT", "UPLOADING", "PENDING", "IN_REVIEW", "CHANGES_REQUESTED"];

export class AccountDeletionError extends Error {
  constructor(readonly status: 403 | 404 | 409, message: string) {
    super(message);
    this.name = "AccountDeletionError";
  }
}

export async function deleteOwnAccount(input: { userId: string; currentPassword: string }) {
  await connectToDatabase();
  await ensureAdminUserMutationLock();
  const userId = new Types.ObjectId(input.userId);
  const user = await UserModel.findOne({ _id: userId, status: "ACTIVE" })
    .select("email role sessionVersion +passwordHash")
    .lean();
  if (!user) throw new AccountDeletionError(404, "This active account could not be found.");
  if (!user.passwordHash || !await verifyPassword(input.currentPassword, user.passwordHash)) {
    throw new AccountDeletionError(403, "The current password is incorrect.");
  }

  const deletedEmail = `deleted-${userId.toString()}@deleted.invalid`;
  const session = await mongoose.startSession();
  let storageKeys: string[] = [];
  let removedSubmissions = 0;
  try {
    await session.withTransaction(async () => {
      await acquireAdminUserMutationLock(session);
      const current = await UserModel.findOne({
        _id: userId,
        status: "ACTIVE",
        sessionVersion: user.sessionVersion,
        passwordHash: user.passwordHash,
      }).select("role sessionVersion +passwordHash +avatarObjectKey").session(session).lean();
      if (!current) throw new AccountDeletionError(409, "Account security details changed. Sign in again and retry.");
      if (current.role === "SUPER_ADMIN") {
        const otherSuperAdmins = await UserModel.countDocuments({ _id: { $ne: userId }, role: "SUPER_ADMIN", status: "ACTIVE" }).session(session);
        if (otherSuperAdmins < 1) throw new AccountDeletionError(409, "The last active super administrator account cannot be deleted.");
      }

      const submissions = await SubmissionModel.find({ uploader: userId, status: { $in: removableSubmissionStatuses } })
        .select("+uploadObjectKey +audioObjectKey +uploadArtworkObjectKey +artworkObjectKey")
        .session(session)
        .lean();
      const playlists = await PlaylistModel.find({ owner: userId }).select("+artworkObjectKey").session(session).lean();
      const reports = await CopyrightReportModel.find({ reporter: userId }).select("_id +pendingEvidenceObjectKey").session(session).lean();

      const removed = await SubmissionModel.deleteMany(
        { _id: { $in: submissions.map(({ _id }) => _id) }, uploader: userId, status: { $in: removableSubmissionStatuses } },
        { session },
      );
      if (removed.deletedCount !== submissions.length) throw new AccountDeletionError(409, "A submission changed while account deletion was in progress. Retry the request.");
      removedSubmissions = removed.deletedCount;
      storageKeys = [
        ...submissions.flatMap((submission) => [submission.uploadObjectKey, submission.audioObjectKey, submission.uploadArtworkObjectKey, submission.artworkObjectKey]),
        ...playlists.map((playlist) => playlist.artworkObjectKey),
        ...reports.map((report) => report.pendingEvidenceObjectKey),
        current.avatarObjectKey,
      ].filter((key): key is string => Boolean(key));

      await PlaylistModel.deleteMany({ owner: userId }, { session });
      await FavoriteModel.deleteMany({ user: userId }, { session });
      await AlbumFavoriteModel.deleteMany({ user: userId }, { session });
      await FollowModel.deleteMany({ user: userId }, { session });
      await ListeningHistoryModel.deleteMany({ user: userId }, { session });
      await UserPlayerStateModel.deleteOne({ user: userId }, { session });
      await UserDesktopSyncModel.deleteOne({ user: userId }, { session });
      await NotificationModel.deleteMany({ user: userId }, { session });
      await ReminderModel.deleteMany({ user: userId }, { session });
      await PushSubscriptionModel.deleteMany({ user: userId }, { session });
      await CreatorProfileModel.deleteOne({ user: userId }, { session });
      await SubmissionModel.updateMany({ reviewer: userId, status: "IN_REVIEW" }, {
        $set: { status: "PENDING", reviewer: null },
        $unset: { reviewNote: 1, reviewedAt: 1 },
      }, { session });
      await CopyrightReportModel.updateMany({ reviewer: userId, status: "IN_REVIEW" }, { $set: { status: "OPEN", reviewer: null } }, { session });

      if (reports.length) {
        await CopyrightReportModel.updateMany({ reporter: userId }, {
          $set: { reporter: null, claimantName: "Deleted account", claimantEmail: deletedEmail },
          $unset: {
            pendingEvidenceObjectKey: 1,
            pendingEvidenceContentType: 1,
            pendingEvidenceSizeBytes: 1,
            evidenceUploadTokenHash: 1,
            evidenceUploadExpiresAt: 1,
          },
        }, { session });
        await CopyrightEmailOutboxModel.deleteMany({ report: { $in: reports.map(({ _id }) => _id) } }, { session });
      }

      const changed = await UserModel.updateOne({ _id: userId, status: "ACTIVE", sessionVersion: current.sessionVersion }, {
        $set: {
          email: deletedEmail,
          name: "Deleted account",
          role: "USER",
          status: "DELETED",
          emailVerifiedAt: null,
        },
        $inc: { sessionVersion: 1 },
        $unset: {
          avatarObjectKey: 1,
          passwordHash: 1,
          oauthAccounts: 1,
          verificationTokenHash: 1,
          verificationCodeHash: 1,
          verificationExpiresAt: 1,
          pendingEmail: 1,
          emailChangeTokenHash: 1,
          emailChangeExpiresAt: 1,
          passwordResetTokenHash: 1,
          passwordResetExpiresAt: 1,
        },
      }, { session });
      if (!changed.modifiedCount) throw new AccountDeletionError(409, "This account changed while deletion was in progress. Retry the request.");

      await AuditLogModel.create([{
        actor: userId,
        action: "USER_DELETED",
        subjectType: "User",
        subjectId: userId,
        summary: `Account data anonymized; private library data removed and ${removedSubmissions} unreviewed submissions discarded.`,
      }], { session });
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
  return { deleted: true, removedSubmissions, cleanupFailures };
}
