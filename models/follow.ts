import { model, models, Schema, type Model, type Types } from "mongoose";

export interface FollowRecord {
  user: Types.ObjectId;
  artist: Types.ObjectId;
}

const followSchema = new Schema<FollowRecord>(
  {
    user: { type: Schema.Types.ObjectId, ref: "User", required: true },
    artist: { type: Schema.Types.ObjectId, ref: "Artist", required: true },
  },
  { timestamps: true, versionKey: false },
);

followSchema.index({ user: 1, artist: 1 }, { unique: true });
followSchema.index({ artist: 1, createdAt: -1 });

export const FollowModel: Model<FollowRecord> = models.Follow as Model<FollowRecord> ??
  model<FollowRecord>("Follow", followSchema);
