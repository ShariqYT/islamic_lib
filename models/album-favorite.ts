import { model, models, Schema, type Model, type Types } from "mongoose";

export interface AlbumFavoriteRecord {
  user: Types.ObjectId;
  album: Types.ObjectId;
}

const albumFavoriteSchema = new Schema<AlbumFavoriteRecord>(
  {
    user: { type: Schema.Types.ObjectId, ref: "User", required: true },
    album: { type: Schema.Types.ObjectId, ref: "Album", required: true },
  },
  { timestamps: true, versionKey: false },
);

albumFavoriteSchema.index({ user: 1, album: 1 }, { unique: true });
albumFavoriteSchema.index({ user: 1, createdAt: -1 });

export const AlbumFavoriteModel: Model<AlbumFavoriteRecord> = models.AlbumFavorite as Model<AlbumFavoriteRecord> ??
  model<AlbumFavoriteRecord>("AlbumFavorite", albumFavoriteSchema);
