import { model, models, Schema, type Model, type Types } from "mongoose";
import { catalogLanguages } from "@/lib/validation/catalog";

export const submissionStatuses = [
  "DRAFT",
  "UPLOADING",
  "PENDING",
  "IN_REVIEW",
  "APPROVED",
  "REJECTED",
  "CHANGES_REQUESTED",
  "TAKEN_DOWN",
] as const;

export type SubmissionStatus = (typeof submissionStatuses)[number];

export interface SubmissionRecord {
  uploader: Types.ObjectId;
  title: string;
  artistName: string;
  artist?: Types.ObjectId | null;
  albumTitle?: string;
  language: (typeof catalogLanguages)[number];
  transliteration?: string;
  description?: string;
  credits?: string;
  lyrics?: string;
  translation?: string;
  translationLanguage?: string;
  uploadObjectKey?: string;
  audioObjectKey?: string;
  uploadArtworkObjectKey?: string;
  audioContentType?: string;
  audioSizeBytes?: number;
  artworkContentType?: string;
  artworkSizeBytes?: number;
  durationSeconds?: number;
  artworkObjectKey?: string;
  uploadActivityAt?: Date;
  cleanupClaimedAt?: Date | null;
  cleanupClaimToken?: string;
  rightsDeclaration: boolean;
  offlinePermissionDeclaration?: boolean;
  status: SubmissionStatus;
  reviewer?: Types.ObjectId | null;
  reviewNote?: string;
  reviewedAt?: Date | null;
  publishedTrack?: Types.ObjectId | null;
  createdAt?: Date;
  updatedAt?: Date;
}

const submissionSchema = new Schema<SubmissionRecord>(
  {
    uploader: { type: Schema.Types.ObjectId, ref: "User", required: true },
    title: { type: String, required: true, trim: true, maxlength: 180 },
    artistName: { type: String, required: true, trim: true, maxlength: 120 },
    artist: { type: Schema.Types.ObjectId, ref: "Artist", default: null },
    albumTitle: { type: String, trim: true, maxlength: 180 },
    language: { type: String, enum: catalogLanguages, required: true },
    transliteration: { type: String, trim: true, maxlength: 300 },
    description: { type: String, trim: true, maxlength: 4_000 },
    credits: { type: String, trim: true, maxlength: 2_000 },
    lyrics: { type: String, trim: true, maxlength: 20_000, select: false },
    translation: { type: String, trim: true, maxlength: 20_000, select: false },
    translationLanguage: { type: String, trim: true, maxlength: 40, select: false },
    uploadObjectKey: { type: String, select: false },
    audioObjectKey: { type: String, select: false },
    uploadArtworkObjectKey: { type: String, select: false },
    audioContentType: { type: String, maxlength: 80, select: false },
    audioSizeBytes: { type: Number, min: 0, max: 104_857_600, select: false },
    artworkContentType: { type: String, enum: ["image/jpeg", "image/png", "image/webp"], select: false },
    artworkSizeBytes: { type: Number, min: 8, max: 5_242_880, select: false },
    durationSeconds: { type: Number, min: 1, max: 7_200, select: false },
    artworkObjectKey: { type: String, select: false },
    uploadActivityAt: { type: Date, select: false },
    cleanupClaimedAt: { type: Date, default: null, select: false },
    cleanupClaimToken: { type: String, select: false },
    rightsDeclaration: { type: Boolean, required: true, validate: (value: boolean) => value === true },
    offlinePermissionDeclaration: { type: Boolean, default: false, required: true },
    status: { type: String, enum: submissionStatuses, default: "DRAFT", required: true },
    reviewer: { type: Schema.Types.ObjectId, ref: "User", default: null },
    reviewNote: { type: String, trim: true, maxlength: 4_000 },
    reviewedAt: { type: Date, default: null },
    publishedTrack: { type: Schema.Types.ObjectId, ref: "Track", default: null },
  },
  { timestamps: true, versionKey: false },
);

submissionSchema.index({ status: 1, createdAt: 1, _id: 1 });
submissionSchema.index({ status: 1, uploadActivityAt: 1, createdAt: 1, _id: 1 });
submissionSchema.index({ uploader: 1, createdAt: -1, _id: -1 });

export const SubmissionModel: Model<SubmissionRecord> = models.NasheedSubmission as Model<SubmissionRecord> ??
  model<SubmissionRecord>("NasheedSubmission", submissionSchema);
