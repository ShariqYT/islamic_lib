import { model, models, Schema, type Model, type Types } from "mongoose";

export interface CopyrightReportRecord {
  track?: Types.ObjectId | null;
  reporter?: Types.ObjectId | null;
  claimantName: string;
  claimantEmail: string;
  workDescription: string;
  claimOfAuthority: boolean;
  evidenceObjectKey?: string;
  pendingEvidenceObjectKey?: string;
  pendingEvidenceContentType?: string;
  pendingEvidenceSizeBytes?: number;
  evidenceUploadTokenHash?: string;
  evidenceUploadExpiresAt?: Date;
  status: "OPEN" | "IN_REVIEW" | "TAKEDOWN" | "REJECTED" | "RESOLVED";
  reviewer?: Types.ObjectId | null;
  resolutionNote?: string;
}

const copyrightReportSchema = new Schema<CopyrightReportRecord>(
  {
    track: { type: Schema.Types.ObjectId, ref: "Track", default: null },
    reporter: { type: Schema.Types.ObjectId, ref: "User", default: null, select: false },
    claimantName: { type: String, required: true, trim: true, maxlength: 160, select: false },
    claimantEmail: { type: String, required: true, trim: true, lowercase: true, maxlength: 254, select: false },
    workDescription: { type: String, required: true, trim: true, maxlength: 4_000, select: false },
    claimOfAuthority: { type: Boolean, required: true, validate: (value: boolean) => value === true },
    evidenceObjectKey: { type: String, select: false },
    pendingEvidenceObjectKey: { type: String, select: false },
    pendingEvidenceContentType: { type: String, select: false },
    pendingEvidenceSizeBytes: { type: Number, select: false },
    evidenceUploadTokenHash: { type: String, select: false },
    evidenceUploadExpiresAt: { type: Date, select: false },
    status: { type: String, enum: ["OPEN", "IN_REVIEW", "TAKEDOWN", "REJECTED", "RESOLVED"], default: "OPEN", required: true },
    reviewer: { type: Schema.Types.ObjectId, ref: "User", default: null },
    resolutionNote: { type: String, trim: true, maxlength: 4_000, select: false },
  },
  { timestamps: true, versionKey: false },
);

copyrightReportSchema.index({ status: 1, createdAt: 1, _id: 1 });
copyrightReportSchema.index({ track: 1, createdAt: -1 });

export const CopyrightReportModel: Model<CopyrightReportRecord> = models.CopyrightReport as Model<CopyrightReportRecord> ??
  model<CopyrightReportRecord>("CopyrightReport", copyrightReportSchema);
