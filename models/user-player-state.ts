import { model, models, Schema, type Model, type Types } from "mongoose";

export interface UserPlayerStateRecord {
  user: Types.ObjectId;
  tracks: Types.ObjectId[];
  currentIndex: number;
  positionSeconds: number;
  volume: number;
  shuffle: boolean;
  repeat: "off" | "all" | "one";
  createdAt?: Date;
  updatedAt?: Date;
}

const schema = new Schema<UserPlayerStateRecord>({
  user: { type: Schema.Types.ObjectId, ref: "User", required: true },
  tracks: { type: [{ type: Schema.Types.ObjectId, ref: "Track" }], default: [], maxlength: 500 },
  currentIndex: { type: Number, min: 0, default: 0 },
  positionSeconds: { type: Number, min: 0, max: 7_200, default: 0 },
  volume: { type: Number, min: 0, max: 1, default: 0.8 },
  shuffle: { type: Boolean, default: false },
  repeat: { type: String, enum: ["off", "all", "one"], default: "off" },
}, { timestamps: true, versionKey: false });

schema.index({ user: 1 }, { unique: true });

export const UserPlayerStateModel: Model<UserPlayerStateRecord> = models.UserPlayerState as Model<UserPlayerStateRecord> ??
  model<UserPlayerStateRecord>("UserPlayerState", schema);
