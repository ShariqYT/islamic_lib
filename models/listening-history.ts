import { model, models, Schema, type Model, type Types } from "mongoose";

export interface ListeningHistoryRecord {
  user: Types.ObjectId;
  track: Types.ObjectId;
  sessionId: string;
  playedAt: Date;
  secondsPlayed: number;
  completed: boolean;
}

const historySchema = new Schema<ListeningHistoryRecord>(
  {
    user: { type: Schema.Types.ObjectId, ref: "User", required: true },
    track: { type: Schema.Types.ObjectId, ref: "Track", required: true },
    sessionId: { type: String, required: true, trim: true, maxlength: 36 },
    playedAt: { type: Date, default: Date.now, required: true },
    secondsPlayed: { type: Number, default: 0, min: 0, max: 7_200 },
    completed: { type: Boolean, default: false },
  },
  { timestamps: false, versionKey: false },
);

historySchema.index({ user: 1, playedAt: -1, _id: -1 });
historySchema.index({ user: 1, track: 1, playedAt: -1 });
historySchema.index({ user: 1, sessionId: 1 }, { unique: true });

export const ListeningHistoryModel: Model<ListeningHistoryRecord> = models.ListeningHistory as Model<ListeningHistoryRecord> ??
  model<ListeningHistoryRecord>("ListeningHistory", historySchema);
