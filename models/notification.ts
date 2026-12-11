import { model, models, Schema, type Model, type Types } from "mongoose";

export const notificationKinds = [
  "SUBMISSION_RECEIVED",
  "SUBMISSION_REVIEW",
  "SUBMISSION_APPROVED",
  "SUBMISSION_REJECTED",
  "CHANGES_REQUESTED",
  "SECURITY_ALERT",
  "SYSTEM",
] as const;

export interface NotificationRecord {
  user: Types.ObjectId;
  kind: (typeof notificationKinds)[number];
  title: string;
  body: string;
  actionPath?: string;
  readAt?: Date | null;
  dedupeKey?: string;
  inAppHidden?: boolean;
  emailState: "NOT_QUEUED" | "QUEUED" | "SENDING" | "SENT" | "FAILED";
  emailAttemptCount: number;
  emailNextAttemptAt?: Date;
  emailClaimedAt?: Date | null;
  emailLastError?: string;
  emailSentAt?: Date | null;
  emailBatchOwner?: Types.ObjectId;
  emailBatchId?: string;
  emailBatchItems?: Array<{ submissionId: string; title: string; artistName?: string }>;
  createdAt: Date;
  updatedAt: Date;
}

const notificationSchema = new Schema<NotificationRecord>(
  {
    user: { type: Schema.Types.ObjectId, ref: "User", required: true },
    kind: { type: String, enum: notificationKinds, required: true },
    title: { type: String, required: true, trim: true, maxlength: 160 },
    body: { type: String, required: true, trim: true, maxlength: 2_000 },
    actionPath: { type: String, maxlength: 300 },
    readAt: { type: Date, default: null },
    dedupeKey: { type: String, maxlength: 200 },
    inAppHidden: { type: Boolean, default: false, select: false },
    emailState: { type: String, enum: ["NOT_QUEUED", "QUEUED", "SENDING", "SENT", "FAILED"], default: "NOT_QUEUED" },
    emailAttemptCount: { type: Number, default: 0, min: 0, max: 100 },
    emailNextAttemptAt: { type: Date, default: Date.now, select: false },
    emailClaimedAt: { type: Date, default: null, select: false },
    emailLastError: { type: String, trim: true, maxlength: 80, select: false },
    emailSentAt: { type: Date, default: null, select: false },
    emailBatchOwner: { type: Schema.Types.ObjectId, ref: "User", select: false },
    emailBatchId: { type: String, maxlength: 24, select: false },
    emailBatchItems: { type: [{ _id: false, submissionId: { type: String, required: true }, title: { type: String, required: true, maxlength: 180 }, artistName: { type: String, maxlength: 120 } }], default: undefined, select: false },
  },
  { timestamps: true, versionKey: false },
);

notificationSchema.index({ user: 1, createdAt: -1, _id: -1 });
notificationSchema.index(
  { user: 1, dedupeKey: 1 },
  { unique: true, partialFilterExpression: { dedupeKey: { $type: "string" } } },
);
notificationSchema.index({ emailState: 1, emailNextAttemptAt: 1, createdAt: 1 });
notificationSchema.index({ emailBatchOwner: 1, emailBatchId: 1, emailState: 1 });

// Use a distinct model name for the schema that includes batch metadata. A cached
// pre-batch Notification model can silently strip those fields from updates.
// The collection name stays unchanged for existing notifications and indexes.
export const NotificationModel: Model<NotificationRecord> = models.NotificationBatchV3 as Model<NotificationRecord> ??
  model<NotificationRecord>("NotificationBatchV3", notificationSchema, "notifications");
