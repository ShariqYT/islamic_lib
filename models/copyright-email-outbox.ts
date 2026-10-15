import { model, models, Schema, type Model, type Types } from "mongoose";

export type CopyrightEmailEvent = "RECEIVED" | "DECISION";
export type CopyrightEmailDecision = "TAKEDOWN" | "REJECTED" | "RESOLVED";

export interface CopyrightEmailOutboxRecord {
  report: Types.ObjectId;
  event: CopyrightEmailEvent;
  recipientEmail: string;
  claimantName: string;
  decision?: CopyrightEmailDecision;
  resolutionNote?: string;
  emailState: "QUEUED" | "SENDING" | "SENT" | "FAILED";
  emailAttemptCount: number;
  emailNextAttemptAt?: Date | null;
  emailClaimedAt?: Date | null;
  emailLastError?: string;
  emailSentAt?: Date | null;
  createdAt: Date;
}

const copyrightEmailOutboxSchema = new Schema<CopyrightEmailOutboxRecord>(
  {
    report: { type: Schema.Types.ObjectId, ref: "CopyrightReport", required: true },
    event: { type: String, enum: ["RECEIVED", "DECISION"], required: true },
    recipientEmail: { type: String, required: true, trim: true, lowercase: true, maxlength: 254, select: false },
    claimantName: { type: String, required: true, trim: true, maxlength: 160, select: false },
    decision: { type: String, enum: ["TAKEDOWN", "REJECTED", "RESOLVED"], select: false },
    resolutionNote: { type: String, trim: true, maxlength: 4_000, select: false },
    emailState: { type: String, enum: ["QUEUED", "SENDING", "SENT", "FAILED"], default: "QUEUED", required: true },
    emailAttemptCount: { type: Number, default: 0, min: 0, max: 100 },
    emailNextAttemptAt: { type: Date, default: Date.now, select: false },
    emailClaimedAt: { type: Date, default: null, select: false },
    emailLastError: { type: String, trim: true, maxlength: 80, select: false },
    emailSentAt: { type: Date, default: null, select: false },
  },
  { timestamps: { createdAt: true, updatedAt: false }, versionKey: false },
);

copyrightEmailOutboxSchema.index({ report: 1, event: 1 }, { unique: true });
copyrightEmailOutboxSchema.index({ emailState: 1, emailNextAttemptAt: 1, createdAt: 1 });

export const CopyrightEmailOutboxModel: Model<CopyrightEmailOutboxRecord> = models.CopyrightEmailOutbox as Model<CopyrightEmailOutboxRecord> ??
  model<CopyrightEmailOutboxRecord>("CopyrightEmailOutbox", copyrightEmailOutboxSchema);
