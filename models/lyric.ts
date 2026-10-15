import { model, models, Schema, type Model, type Types } from "mongoose";

export interface LyricLine {
  startMs: number;
  text: string;
  wordStartMs?: number[];
  transliteration?: string;
  translation?: string;
  translationWordStartMs?: number[];
}

export interface LyricRecord {
  track: Types.ObjectId;
  language: string;
  translationLanguage?: string;
  lines: LyricLine[];
  unsyncedText?: string;
  unsyncedTranslation?: string;
  status: "DRAFT" | "PUBLISHED" | "HIDDEN";
  submittedBy: Types.ObjectId;
}

const lineSchema = new Schema<LyricLine>(
  {
    startMs: { type: Number, required: true, min: 0, max: 7_200_000 },
    text: { type: String, required: true, trim: true, maxlength: 2_000 },
    wordStartMs: { type: [Number], default: undefined },
    transliteration: { type: String, trim: true, maxlength: 2_000 },
    translation: { type: String, trim: true, maxlength: 2_000 },
    translationWordStartMs: { type: [Number], default: undefined },
  },
  { _id: false },
);

const lyricSchema = new Schema<LyricRecord>(
  {
    track: { type: Schema.Types.ObjectId, ref: "Track", required: true },
    language: { type: String, required: true, maxlength: 40 },
    translationLanguage: { type: String, trim: true, maxlength: 40 },
    lines: { type: [lineSchema], default: [] },
    unsyncedText: { type: String, trim: true, maxlength: 20_000 },
    unsyncedTranslation: { type: String, trim: true, maxlength: 20_000 },
    status: { type: String, enum: ["DRAFT", "PUBLISHED", "HIDDEN"], default: "DRAFT", required: true },
    submittedBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
  },
  { timestamps: true, versionKey: false },
);

lyricSchema.index({ track: 1, language: 1 }, { unique: true });
lyricSchema.index({ status: 1, track: 1 });

export const LyricModel: Model<LyricRecord> = models.Lyric as Model<LyricRecord> ??
  model<LyricRecord>("Lyric", lyricSchema);
