import { model, models, Schema, type Model, type Types } from "mongoose";

export interface AlbumRecord {
  title: string;
  normalizedTitle?: string;
  slug: string;
  primaryArtist: Types.ObjectId;
  releaseDate?: Date | null;
  artworkObjectKey?: string;
  status: "DRAFT" | "PUBLISHED" | "HIDDEN";
  createdBy: Types.ObjectId;
}

const albumSchema = new Schema<AlbumRecord>(
  {
    title: { type: String, required: true, trim: true, maxlength: 180 },
    normalizedTitle: { type: String, trim: true, lowercase: true, maxlength: 220, select: false },
    slug: { type: String, required: true, trim: true, lowercase: true, maxlength: 200 },
    primaryArtist: { type: Schema.Types.ObjectId, ref: "Artist", required: true },
    releaseDate: { type: Date, default: null },
    artworkObjectKey: { type: String, select: false },
    status: { type: String, enum: ["DRAFT", "PUBLISHED", "HIDDEN"], default: "DRAFT", required: true },
    createdBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
  },
  { timestamps: true, versionKey: false },
);

albumSchema.index({ slug: 1 }, { unique: true });
albumSchema.index({ primaryArtist: 1, status: 1, releaseDate: -1 });
albumSchema.index({ primaryArtist: 1, normalizedTitle: 1 }, { unique: true, partialFilterExpression: { normalizedTitle: { $type: "string" } } });

export const AlbumModel: Model<AlbumRecord> = models.Album as Model<AlbumRecord> ??
  model<AlbumRecord>("Album", albumSchema);
