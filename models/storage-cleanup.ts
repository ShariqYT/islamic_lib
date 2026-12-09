import { model, models, Schema, type Model } from "mongoose";

interface StorageCleanupRecord {
  key: string;
  notBefore: Date;
  attempts: number;
  createdAt?: Date;
}

const schema = new Schema<StorageCleanupRecord>({
  key: { type: String, required: true, select: false },
  notBefore: { type: Date, required: true, default: Date.now },
  attempts: { type: Number, required: true, default: 0 },
}, { timestamps: true, versionKey: false });
schema.index({ notBefore: 1, _id: 1 });
export const StorageCleanupModel: Model<StorageCleanupRecord> = models.StorageCleanup as Model<StorageCleanupRecord> ?? model<StorageCleanupRecord>("StorageCleanup", schema);
