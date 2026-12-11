import "server-only";
import { connectToDatabase } from "@/lib/db/connect";
import { sendNotificationEmail } from "@/lib/email/verification";
import { notificationEmailMaxAttempts, notificationEmailRetryDelay, safeEmailErrorCode } from "@/lib/email/outbox-policy";
import { NotificationModel } from "@/models/notification";
import { UserModel } from "@/models/user";
import { Types } from "mongoose";

const leaseDurationMs = 5 * 60_000;

export async function processNotificationEmailOutbox(maxItems = 10, batch?: { ownerId: string; batchId: string; type: "submission" | "approval" }) {
  await connectToDatabase();
  // Finalizing a batch should not spend its limited processing budget on older, unrelated mail.
  const batchFilter = batch ? { emailBatchOwner: new Types.ObjectId(batch.ownerId), emailBatchId: batch.batchId, kind: { $in: batch.type === "submission" ? ["SUBMISSION_RECEIVED", "SUBMISSION_REVIEW"] as const : ["SUBMISSION_APPROVED"] as const } } : {};
  const limit = Math.max(1, Math.min(25, Math.floor(maxItems)));
  let sent = 0;
  let failed = 0;

  const staleClaim = new Date(Date.now() - leaseDurationMs);
  const exhausted = await NotificationModel.updateMany(
    {
      ...batchFilter,
      emailState: "SENDING",
      emailAttemptCount: { $gte: notificationEmailMaxAttempts },
      $or: [{ emailClaimedAt: null }, { emailClaimedAt: { $lte: staleClaim } }],
    },
    { $set: { emailState: "FAILED", emailClaimedAt: null, emailLastError: "DELIVERY_ATTEMPTS_EXHAUSTED" } },
  );
  failed += exhausted.modifiedCount;

  for (let processed = 0; processed < limit; processed += 1) {
    const now = new Date();
    const reclaimBefore = new Date(now.getTime() - leaseDurationMs);
    const notification = await NotificationModel.findOneAndUpdate(
      { ...batchFilter, emailAttemptCount: { $lt: notificationEmailMaxAttempts }, $or: [
        { emailState: "QUEUED", $or: [{ emailNextAttemptAt: null }, { emailNextAttemptAt: { $lte: now } }] },
        { emailState: "SENDING", $or: [{ emailClaimedAt: null }, { emailClaimedAt: { $lte: reclaimBefore } }] },
      ] },
      {
        $set: { emailState: "SENDING", emailClaimedAt: now },
        $inc: { emailAttemptCount: 1 },
      },
      { returnDocument: "after", sort: { createdAt: 1, _id: 1 } },
    ).select("user kind title body actionPath dedupeKey emailAttemptCount +emailNextAttemptAt +emailClaimedAt +emailBatchItems").lean();

    if (!notification) break;
    // Never send a misleading bulk email if its recording list was not persisted.
    if (notification.dedupeKey?.startsWith("bulk:") && !notification.emailBatchItems?.length) {
      await NotificationModel.updateOne(
        { _id: notification._id, emailState: "SENDING" },
        { $set: { emailState: "FAILED", emailClaimedAt: null, emailLastError: "BATCH_ITEMS_MISSING" } },
      );
      failed += 1;
      continue;
    }
    const recipient = await UserModel.findOne({
      _id: notification.user,
      status: "ACTIVE",
      emailVerifiedAt: { $type: "date" },
    }).select("email name").lean();

    if (!recipient) {
      await NotificationModel.updateOne(
        { _id: notification._id, emailState: "SENDING" },
        { $set: { emailState: "FAILED", emailClaimedAt: null, emailLastError: "VERIFIED_RECIPIENT_REQUIRED" } },
      );
      failed += 1;
      continue;
    }

    try {
      await sendNotificationEmail({
        email: recipient.email,
        name: recipient.name,
        title: notification.title,
        body: notification.body,
        actionPath: notification.actionPath,
        notificationId: notification._id.toString(),
        ...(notification.emailBatchItems?.length ? { batchItems: notification.emailBatchItems, batchStatus: notification.kind === "SUBMISSION_APPROVED" ? "Approved and published" : "Pending review at submission" } : {}),
      });
      await NotificationModel.updateOne(
        { _id: notification._id, emailState: "SENDING" },
        { $set: { emailState: "SENT", emailSentAt: new Date(), emailClaimedAt: null }, $unset: { emailLastError: 1 } },
      );
      sent += 1;
    } catch (error) {
      const errorCode = safeEmailErrorCode(error);
      const attempt = notification.emailAttemptCount;
      const isExhausted = attempt >= notificationEmailMaxAttempts;
      const delay = notificationEmailRetryDelay(attempt);
      await NotificationModel.updateOne(
        { _id: notification._id, emailState: "SENDING" },
        {
          $set: {
            emailState: isExhausted ? "FAILED" : "QUEUED",
            emailClaimedAt: null,
            emailNextAttemptAt: new Date(Date.now() + delay),
            emailLastError: errorCode,
          },
        },
      );
      failed += 1;
    }
  }

  const remaining = await NotificationModel.countDocuments({ ...batchFilter, emailState: "QUEUED" });
  return { sent, failed, remaining };
}
