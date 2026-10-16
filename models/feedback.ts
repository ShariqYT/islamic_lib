import { model, models, Schema, type Model, type Types } from "mongoose";
import { feedbackKinds, feedbackStatuses, feedbackTargetTypes, type FeedbackKind, type FeedbackStatus, type FeedbackTargetType } from "@/lib/feedback/kinds";

/** A listener's report or suggested correction (a verse, a translation, lyrics, audio or the site itself). */
export interface FeedbackRecord {
  user?: Types.ObjectId | null;
  email?: string;
  kind: FeedbackKind;
  target: { type: FeedbackTargetType; ref: string; label: string };
  message: string;
  suggestion?: string;
  pageUrl?: string;
  status: FeedbackStatus;
  adminNote?: string;
  reviewer?: Types.ObjectId | null;
  reviewedAt?: Date | null;
  createdAt?: Date;
  updatedAt?: Date;
}

const feedbackSchema = new Schema<FeedbackRecord>(
  {
    user: { type: Schema.Types.ObjectId, ref: "User", default: null },
    email: { type: String, trim: true, lowercase: true, maxlength: 254 },
    kind: { type: String, enum: feedbackKinds, required: true },
    target: {
      type: { type: String, enum: feedbackTargetTypes, required: true },
      ref: { type: String, required: true, trim: true, maxlength: 300 },
      label: { type: String, required: true, trim: true, maxlength: 200 },
    },
    message: { type: String, required: true, trim: true, maxlength: 2_000 },
    suggestion: { type: String, trim: true, maxlength: 4_000 },
    pageUrl: { type: String, trim: true, maxlength: 500 },
    status: { type: String, enum: feedbackStatuses, default: "OPEN", required: true },
    adminNote: { type: String, trim: true, maxlength: 2_000 },
    reviewer: { type: Schema.Types.ObjectId, ref: "User", default: null },
    reviewedAt: { type: Date, default: null },
  },
  { timestamps: true, versionKey: false },
);

feedbackSchema.index({ status: 1, createdAt: -1 });
feedbackSchema.index({ kind: 1, status: 1, createdAt: -1 });
feedbackSchema.index({ user: 1, createdAt: -1 });

export const FeedbackModel: Model<FeedbackRecord> = models.Feedback as Model<FeedbackRecord> ?? model<FeedbackRecord>("Feedback", feedbackSchema);
