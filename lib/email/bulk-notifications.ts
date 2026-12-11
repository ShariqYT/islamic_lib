import "server-only";
import { Types, type ClientSession } from "mongoose";
import { NotificationModel, type NotificationRecord } from "@/models/notification";

/** Each item is added in its submission transaction. A stale batch becomes eligible after 24h. */
export async function queueBulkNotification(input: {
  owner: Types.ObjectId; batchId: string; recipient: Types.ObjectId;
  kind: NotificationRecord["kind"]; title: string; body: string; actionPath: string;
  submissionId: Types.ObjectId; submissionTitle: string; artistName?: string; session: ClientSession;
}) {
  const dedupeKey = `bulk:${input.owner.toString()}:${input.batchId}:${input.kind}`;
  await NotificationModel.updateOne(
    { user: input.recipient, dedupeKey, emailState: "QUEUED" },
    { $setOnInsert: { user: input.recipient, dedupeKey, kind: input.kind, title: input.title, body: input.body, actionPath: input.actionPath, emailState: "QUEUED", emailBatchOwner: input.owner, emailBatchId: input.batchId },
      $set: { emailNextAttemptAt: new Date(Date.now() + 24 * 60 * 60_000) },
      $addToSet: { emailBatchItems: { submissionId: input.submissionId.toString(), title: input.submissionTitle, ...(input.artistName ? { artistName: input.artistName } : {}) } } },
    { upsert: true, session: input.session },
  );
}

/** Only the authenticated batch owner may release their queued summaries. */
export async function releaseBulkNotifications(ownerId: string, batchId: string, type: "submission" | "approval") {
  const kinds: NotificationRecord["kind"][] = type === "submission" ? ["SUBMISSION_RECEIVED", "SUBMISSION_REVIEW"] : ["SUBMISSION_APPROVED"];
  return NotificationModel.updateMany(
    { emailBatchOwner: new Types.ObjectId(ownerId), emailBatchId: batchId, kind: { $in: kinds }, emailState: "QUEUED" },
    { $set: { emailNextAttemptAt: new Date() } },
  );
}
