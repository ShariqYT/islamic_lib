import { model, models, Schema, type Model } from "mongoose";
export interface WebsiteVisitorRecord { tokenHash: string; createdAt: Date }
const schema = new Schema<WebsiteVisitorRecord>({ tokenHash: { type: String, required: true }, createdAt: { type: Date, required: true, default: Date.now } }, { versionKey: false });
schema.index({ tokenHash: 1 }, { unique: true });
export const WebsiteVisitorModel: Model<WebsiteVisitorRecord> = models.WebsiteVisitor as Model<WebsiteVisitorRecord> ?? model<WebsiteVisitorRecord>("WebsiteVisitor", schema);
