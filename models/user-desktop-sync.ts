import { model, models, Schema, type Model, type Types } from "mongoose";
import type { DesktopSyncData } from "@/lib/validation/desktop-sync";

interface UserDesktopSyncRecord {
  user: Types.ObjectId;
  revision: number;
  data: DesktopSyncData;
  updatedAt?: Date;
}
const schema = new Schema<UserDesktopSyncRecord>({
  user: { type: Schema.Types.ObjectId, ref: "User", required: true },
  revision: { type: Number, required: true, min: 1 },
  data: { type: Schema.Types.Mixed, required: true },
}, { timestamps: true, versionKey: false });
schema.index({ user: 1 }, { unique: true });
export const UserDesktopSyncModel: Model<UserDesktopSyncRecord> = models.UserDesktopSync as Model<UserDesktopSyncRecord> ?? model<UserDesktopSyncRecord>("UserDesktopSync", schema);
