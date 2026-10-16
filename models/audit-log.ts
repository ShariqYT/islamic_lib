import { model, models, Schema, type Model, type Types } from "mongoose";

export const auditActions = [
  "USER_REGISTERED",
  "USER_SUSPENDED",
  "USER_RESTORED",
  "USER_ROLE_CHANGED",
  "USER_EMAIL_CHANGED",
  "USER_DELETED",
  "ARTIST_CREATED",
  "ALBUM_CREATED",
  "ARTIST_DELETED",
  "ALBUM_DELETED",
  "COPYRIGHT_REPORT_CREATED",
  "TRACK_CREATED",
  "TRACK_UPDATED",
  "TRACK_PUBLISHED",
  "TRACK_DELETED",
  "TRACK_TAKEN_DOWN",
  "ARTIST_UPDATED",
  "ALBUM_UPDATED",
  "SUBMISSION_CREATED",
  "SUBMISSION_SUBMITTED",
  "SUBMISSION_CANCELLED",
  "SUBMISSION_UPLOAD_EXPIRED",
  "SUBMISSION_REVIEWED",
  "PLAYLIST_UPDATED",
  "COPYRIGHT_REPORT_UPDATED",
  "CREATOR_PROFILE_UPDATED",
  "CREATOR_PROFILE_REVIEWED",
  "PLAYLIST_MODERATED",
  "SUBMISSION_UPDATED",
  "SUBMISSION_DELETED",
  "SUBMISSION_MEDIA_UPDATED",
  "TRACK_MEDIA_UPDATED",
  "LYRICS_GENERATED",
  "FEEDBACK_REVIEWED",
] as const;

export interface AuditLogRecord {
  actor?: Types.ObjectId | null;
  action: (typeof auditActions)[number];
  subjectType: string;
  subjectId?: Types.ObjectId | null;
  summary: string;
  requestId?: string;
  createdAt?: Date;
}

const auditLogSchema = new Schema<AuditLogRecord>(
  {
    actor: { type: Schema.Types.ObjectId, ref: "User", default: null },
    action: { type: String, enum: auditActions, required: true },
    subjectType: { type: String, required: true, maxlength: 80 },
    subjectId: { type: Schema.Types.ObjectId, default: null },
    summary: { type: String, required: true, trim: true, maxlength: 4_000 },
    requestId: { type: String, maxlength: 128 },
  },
  { timestamps: { createdAt: true, updatedAt: false }, versionKey: false },
);

auditLogSchema.index({ actor: 1, createdAt: -1 });
auditLogSchema.index({ subjectType: 1, subjectId: 1, createdAt: -1 });

export const AuditLogModel: Model<AuditLogRecord> = models.AuditLog as Model<AuditLogRecord> ??
  model<AuditLogRecord>("AuditLog", auditLogSchema);
