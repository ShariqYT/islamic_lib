import { model, models, Schema, type Model, type Types } from "mongoose";

export interface FavoriteRecord {
  user: Types.ObjectId;
  track: Types.ObjectId;
}

const favoriteSchema = new Schema<FavoriteRecord>(
  {
    user: { type: Schema.Types.ObjectId, ref: "User", required: true },
    track: { type: Schema.Types.ObjectId, ref: "Track", required: true },
  },
  { timestamps: true, versionKey: false },
);

favoriteSchema.index({ user: 1, track: 1 }, { unique: true });
favoriteSchema.index({ user: 1, createdAt: -1 });

export const FavoriteModel: Model<FavoriteRecord> = models.Favorite as Model<FavoriteRecord> ??
  model<FavoriteRecord>("Favorite", favoriteSchema);
