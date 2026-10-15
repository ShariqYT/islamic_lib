import { model, models, Schema, type Model } from "mongoose";

export interface AuthRateLimitRecord {
  key: string;
  count: number;
  expiresAt: Date;
}

const authRateLimitSchema = new Schema<AuthRateLimitRecord>(
  {
    key: { type: String, required: true },
    count: { type: Number, required: true, min: 1 },
    expiresAt: { type: Date, required: true },
  },
  { versionKey: false },
);

authRateLimitSchema.index({ key: 1 }, { unique: true });
authRateLimitSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const AuthRateLimitModel: Model<AuthRateLimitRecord> = models.AuthRateLimit as Model<AuthRateLimitRecord> ??
  model<AuthRateLimitRecord>("AuthRateLimit", authRateLimitSchema);
