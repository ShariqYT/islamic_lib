import { model, models, Schema, type Model, type Types } from "mongoose";

export interface ArtistRecord {
  name: string;
  normalizedName?: string;
  slug: string;
  aliases: string[];
  biography?: string;
  artworkObjectKey?: string;
  status: "DRAFT" | "PUBLISHED" | "HIDDEN";
  createdBy: Types.ObjectId;
  createdAt?: Date;
  updatedAt?: Date;
}

const artistSchema = new Schema<ArtistRecord>(
  {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    normalizedName: { type: String, trim: true, lowercase: true, maxlength: 160, select: false },
    slug: { type: String, required: true, trim: true, lowercase: true, maxlength: 140 },
    aliases: { type: [String], default: [] },
    biography: { type: String, trim: true, maxlength: 4_000 },
    artworkObjectKey: { type: String, select: false },
    status: { type: String, enum: ["DRAFT", "PUBLISHED", "HIDDEN"], default: "DRAFT", required: true },
    createdBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
  },
  { timestamps: true, versionKey: false },
);

artistSchema.index({ slug: 1 }, { unique: true });
artistSchema.index({ status: 1, name: 1 });
artistSchema.index({ normalizedName: 1 }, { unique: true, partialFilterExpression: { normalizedName: { $type: "string" } } });

export const ArtistModel: Model<ArtistRecord> = models.Artist as Model<ArtistRecord> ??
  model<ArtistRecord>("Artist", artistSchema);
