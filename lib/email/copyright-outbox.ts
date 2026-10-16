import "server-only";
import { connectToDatabase } from "@/lib/db/connect";
import { sendCopyrightReportDecisionEmail, sendCopyrightReportReceivedEmail } from "@/lib/email/verification";
import { notificationEmailMaxAttempts, notificationEmailRetryDelay, safeEmailErrorCode } from "@/lib/email/outbox-policy";
import { CopyrightEmailOutboxModel } from "@/models/copyright-email-outbox";

const leaseDurationMs = 5 * 60_000;

export async function processCopyrightReportEmailOutbox(maxItems = 10, retryFailed = false) {
  await connectToDatabase();
  const limit = Math.max(1, Math.min(25, Math.floor(maxItems)));
  let sent = 0;
  let failed = 0;
  let requeued = 0;
  if (retryFailed) {
    const retry = await CopyrightEmailOutboxModel.updateMany(
      { emailState: "FAILED" },
      { $set: { emailState: "QUEUED", emailAttemptCount: 0, emailNextAttemptAt: new Date(), emailClaimedAt: null }, $unset: { emailLastError: 1 } },
    );
    requeued = retry.modifiedCount;
  }
  const staleClaim = new Date(Date.now() - leaseDurationMs);
  const exhausted = await CopyrightEmailOutboxModel.updateMany(
    { emailState: "SENDING", emailAttemptCount: { $gte: notificationEmailMaxAttempts }, $or: [{ emailClaimedAt: null }, { emailClaimedAt: { $lte: staleClaim } }] },
    { $set: { emailState: "FAILED", emailClaimedAt: null, emailLastError: "DELIVERY_ATTEMPTS_EXHAUSTED" } },
  );
  failed += exhausted.modifiedCount;

  for (let processed = 0; processed < limit; processed += 1) {
    const now = new Date();
    const reclaimBefore = new Date(now.getTime() - leaseDurationMs);
    const message = await CopyrightEmailOutboxModel.findOneAndUpdate(
      { emailAttemptCount: { $lt: notificationEmailMaxAttempts }, $or: [
        { emailState: "QUEUED", $or: [{ emailNextAttemptAt: null }, { emailNextAttemptAt: { $lte: now } }] },
        { emailState: "SENDING", $or: [{ emailClaimedAt: null }, { emailClaimedAt: { $lte: reclaimBefore } }] },
      ] },
      { $set: { emailState: "SENDING", emailClaimedAt: now }, $inc: { emailAttemptCount: 1 } },
      { returnDocument: "after", sort: { createdAt: 1, _id: 1 } },
    ).select("report event decision emailAttemptCount +recipientEmail +claimantName +resolutionNote +emailNextAttemptAt +emailClaimedAt").lean();
    if (!message) break;

    try {
      if (message.event === "RECEIVED") {
        await sendCopyrightReportReceivedEmail({ email: message.recipientEmail, name: message.claimantName, reportId: message.report.toString() });
      } else if (message.decision && message.resolutionNote) {
        await sendCopyrightReportDecisionEmail({
          email: message.recipientEmail,
          name: message.claimantName,
          reportId: message.report.toString(),
          decision: message.decision,
          resolutionNote: message.resolutionNote,
        });
      } else {
        throw new Error("COPYRIGHT_EMAIL_CONTENT_MISSING");
      }
      await CopyrightEmailOutboxModel.updateOne(
        { _id: message._id, emailState: "SENDING" },
        {
          $set: { emailState: "SENT", emailSentAt: new Date(), emailClaimedAt: null },
          $unset: { emailLastError: 1, emailNextAttemptAt: 1, recipientEmail: 1, claimantName: 1, decision: 1, resolutionNote: 1 },
        },
      );
      sent += 1;
    } catch (error) {
      const isExhausted = message.emailAttemptCount >= notificationEmailMaxAttempts;
      await CopyrightEmailOutboxModel.updateOne(
        { _id: message._id, emailState: "SENDING" },
        { $set: {
          emailState: isExhausted ? "FAILED" : "QUEUED",
          emailClaimedAt: null,
          emailNextAttemptAt: new Date(Date.now() + notificationEmailRetryDelay(message.emailAttemptCount)),
          emailLastError: safeEmailErrorCode(error),
        } },
      );
      failed += 1;
    }
  }

  const remaining = await CopyrightEmailOutboxModel.countDocuments({ emailState: "QUEUED" });
  return { sent, failed, remaining, requeued };
}
