import { model, models, Schema, type Model, type Types } from "mongoose";

export interface CreatorProfileRecord {
  user: Types.ObjectId;
  displayName: string;
  biography?: string;
  websiteUrl?: string;
  socialLinks: string[];
  status: "PENDING" | "VERIFIED" | "SUSPENDED";
  verifiedAt?: Date | null;
  createdAt?: Date;
  updatedAt?: Date;
}

const creatorProfileSchema = new Schema<CreatorProfileRecord>(
  {
    user: { type: Schema.Types.ObjectId, ref: "User", required: true },
    displayName: { type: String, required: true, trim: true, maxlength: 120 },
    biography: { type: String, trim: true, maxlength: 4_000 },
    websiteUrl: { type: String, trim: true, maxlength: 500 },
    socialLinks: { type: [String], default: [], validate: (links: string[]) => links.length <= 10 },
    status: { type: String, enum: ["PENDING", "VERIFIED", "SUSPENDED"], default: "PENDING", required: true },
    verifiedAt: { type: Date, default: null },
  },
  { timestamps: true, versionKey: false },
);

creatorProfileSchema.index({ user: 1 }, { unique: true });
creatorProfileSchema.index({ status: 1, createdAt: 1 });

export const CreatorProfileModel: Model<CreatorProfileRecord> = models.CreatorProfile as Model<CreatorProfileRecord> ??
  model<CreatorProfileRecord>("CreatorProfile", creatorProfileSchema);
