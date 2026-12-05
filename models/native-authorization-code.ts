import { model, models, Schema, type Model, type Types } from "mongoose";

export interface NativeAuthorizationCodeRecord {
  codeHash: string;
  user: Types.ObjectId;
  sessionVersion: number;
  codeChallenge: string;
  redirectUri: string;
  expiresAt: Date;
}

const schema = new Schema<NativeAuthorizationCodeRecord>(
  {
    codeHash: { type: String, required: true, unique: true, select: false },
    user: { type: Schema.Types.ObjectId, ref: "User", required: true },
    sessionVersion: { type: Number, required: true, min: 0 },
    codeChallenge: { type: String, required: true, select: false },
    redirectUri: { type: String, required: true },
    expiresAt: { type: Date, required: true, expires: 0 },
  },
  { timestamps: true, versionKey: false },
);

schema.index({ user: 1, expiresAt: 1 });

export const NativeAuthorizationCodeModel: Model<NativeAuthorizationCodeRecord> =
  (models.NativeAuthorizationCode as Model<NativeAuthorizationCodeRecord>) ??
  model<NativeAuthorizationCodeRecord>("NativeAuthorizationCode", schema);
