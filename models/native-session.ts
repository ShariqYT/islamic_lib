import { model, models, Schema, type Model, type Types } from "mongoose";

export interface NativeSessionRecord {
  user: Types.ObjectId;
  sessionVersion: number;
  accessTokenHash: string;
  accessExpiresAt: Date;
  refreshTokenHash: string;
  refreshExpiresAt: Date;
  deviceName?: string;
  lastUsedAt: Date;
}

const schema = new Schema<NativeSessionRecord>(
  {
    user: { type: Schema.Types.ObjectId, ref: "User", required: true },
    sessionVersion: { type: Number, required: true, min: 0 },
    accessTokenHash: {
      type: String,
      required: true,
      unique: true,
      select: false,
    },
    accessExpiresAt: { type: Date, required: true },
    refreshTokenHash: {
      type: String,
      required: true,
      unique: true,
      select: false,
    },
    refreshExpiresAt: { type: Date, required: true, expires: 0 },
    deviceName: { type: String, trim: true, maxlength: 80 },
    lastUsedAt: { type: Date, required: true },
  },
  { timestamps: true, versionKey: false },
);

schema.index({ user: 1, refreshExpiresAt: 1 });

export const NativeSessionModel: Model<NativeSessionRecord> =
  (models.NativeSession as Model<NativeSessionRecord>) ??
  model<NativeSessionRecord>("NativeSession", schema);
