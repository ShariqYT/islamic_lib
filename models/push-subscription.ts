import { model, models, Schema, type Model, type Types } from "mongoose";

/** A browser's Web Push endpoint for one signed-in listener (one document per device and browser). */
export interface PushSubscriptionRecord {
  user: Types.ObjectId;
  endpoint: string;
  keys: { p256dh: string; auth: string };
  timeZone: string;
  userAgent?: string;
  lastSuccessAt?: Date | null;
  failureCount: number;
  createdAt?: Date;
  updatedAt?: Date;
}

const pushSubscriptionSchema = new Schema<PushSubscriptionRecord>(
  {
    user: { type: Schema.Types.ObjectId, ref: "User", required: true },
    endpoint: { type: String, required: true, maxlength: 2_048 },
    keys: {
      p256dh: { type: String, required: true, maxlength: 256 },
      auth: { type: String, required: true, maxlength: 128 },
    },
    timeZone: { type: String, required: true, maxlength: 64, default: "UTC" },
    userAgent: { type: String, maxlength: 300 },
    lastSuccessAt: { type: Date, default: null },
    failureCount: { type: Number, default: 0, min: 0 },
  },
  { timestamps: true, versionKey: false },
);

pushSubscriptionSchema.index({ endpoint: 1 }, { unique: true });
pushSubscriptionSchema.index({ user: 1 });

export const PushSubscriptionModel: Model<PushSubscriptionRecord> = models.PushSubscription as Model<PushSubscriptionRecord> ??
  model<PushSubscriptionRecord>("PushSubscription", pushSubscriptionSchema);
