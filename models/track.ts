import { model, models, Schema, type Model, type Types } from "mongoose";
import { catalogLanguages } from "@/lib/validation/catalog";
import { instrumentationValues, moodValues, type Instrumentation, type Mood } from "@/lib/catalog/sound";
import { recordingTypeValues, type RecordingType } from "@/lib/catalog/recording-type";

export type TrackStatus = "DRAFT" | "PUBLISHED" | "HIDDEN" | "TAKEN_DOWN";

export interface TrackRecord {
  title: string;
  slug: string;
  primaryArtist: Types.ObjectId;
  featuredArtists: Types.ObjectId[];
  album?: Types.ObjectId | null;
  language: (typeof catalogLanguages)[number];
  transliteration?: string;
  description?: string;
  credits?: string;
  durationSeconds: number;
  releaseDate?: Date | null;
  mediaObjectKey: string;
  artworkObjectKey?: string;
  status: TrackStatus;
  rightsDeclaredBy: Types.ObjectId;
  rightsDeclaration: boolean;
  offlineAllowed: boolean;
  /** The uploader allows listeners to download the audio file to their device. */
  downloadAllowed: boolean;
  /** Legacy records without a value are treated as nasheeds. */
  recordingType?: RecordingType;
  instrumentation?: Instrumentation | null;
  moods: Mood[];
}

const trackSchema = new Schema<TrackRecord>(
  {
    title: { type: String, required: true, trim: true, maxlength: 180 },
    slug: { type: String, required: true, trim: true, lowercase: true, maxlength: 200 },
    primaryArtist: { type: Schema.Types.ObjectId, ref: "Artist", required: true },
    featuredArtists: { type: [{ type: Schema.Types.ObjectId, ref: "Artist" }], default: [] },
    album: { type: Schema.Types.ObjectId, ref: "Album", default: null },
    language: { type: String, enum: catalogLanguages, required: true },
    transliteration: { type: String, trim: true, maxlength: 300 },
    description: { type: String, trim: true, maxlength: 4_000 },
    credits: { type: String, trim: true, maxlength: 2_000 },
    durationSeconds: { type: Number, required: true, min: 1, max: 7_200 },
    releaseDate: { type: Date, default: null },
    mediaObjectKey: { type: String, required: true, select: false },
    artworkObjectKey: { type: String, select: false },
    status: { type: String, enum: ["DRAFT", "PUBLISHED", "HIDDEN", "TAKEN_DOWN"], default: "DRAFT", required: true },
    rightsDeclaredBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
    rightsDeclaration: { type: Boolean, required: true, validate: (value: boolean) => value === true },
    offlineAllowed: { type: Boolean, default: false, required: true },
    downloadAllowed: { type: Boolean, default: false },
    recordingType: { type: String, enum: recordingTypeValues, default: "NASHEED" },
    instrumentation: { type: String, enum: [...instrumentationValues, null], default: null },
    moods: { type: [{ type: String, enum: moodValues }], default: [] },
  },
  { timestamps: true, versionKey: false },
);

trackSchema.index({ slug: 1 }, { unique: true });
trackSchema.index({ status: 1, releaseDate: -1, _id: -1 });
trackSchema.index({ primaryArtist: 1, status: 1, releaseDate: -1 });
trackSchema.index({ album: 1, status: 1 });
trackSchema.index({ moods: 1, status: 1, releaseDate: -1 });
trackSchema.index({ instrumentation: 1, status: 1 });
trackSchema.index({ recordingType: 1, status: 1 });

export const TrackModel: Model<TrackRecord> = models.Track as Model<TrackRecord> ??
  model<TrackRecord>("Track", trackSchema);
