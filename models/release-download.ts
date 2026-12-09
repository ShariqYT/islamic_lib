import { model, models, Schema, type Model } from "mongoose";

export interface ReleaseDownloadRecord {
  repo: string;
  assetId: number;
  tag: string;
  name: string;
  platform: "android" | "windows-exe" | "windows-msi";
  count: number;
  observedAt: Date;
}
const schema = new Schema<ReleaseDownloadRecord>({
  repo: { type: String, required: true }, assetId: { type: Number, required: true },
  tag: { type: String, required: true }, name: { type: String, required: true },
  platform: { type: String, enum: ["android", "windows-exe", "windows-msi"], required: true },
  count: { type: Number, min: 0, required: true }, observedAt: { type: Date, required: true },
}, { versionKey: false });
schema.index({ repo: 1, assetId: 1 }, { unique: true });
export const ReleaseDownloadModel: Model<ReleaseDownloadRecord> = models.ReleaseDownload as Model<ReleaseDownloadRecord> ?? model<ReleaseDownloadRecord>("ReleaseDownload", schema);
