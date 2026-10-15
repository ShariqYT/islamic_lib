import { model, models, Schema, type Model, type Types } from "mongoose";

export interface PlaylistEntry {
  track: Types.ObjectId;
  position: number;
  addedAt: Date;
}

export interface PlaylistRecord {
  owner: Types.ObjectId;
  title: string;
  description?: string;
  visibility: "PUBLIC" | "UNLISTED" | "PRIVATE";
  moderationStatus: "ACTIVE" | "HIDDEN";
  tracks: PlaylistEntry[];
  artworkObjectKey?: string;
  revision: number;
  createdAt: Date;
  updatedAt: Date;
}

const playlistEntrySchema = new Schema<PlaylistEntry>(
  {
    track: { type: Schema.Types.ObjectId, ref: "Track", required: true },
    position: { type: Number, required: true, min: 0 },
    addedAt: { type: Date, default: Date.now, required: true },
  },
  { _id: false },
);

const playlistSchema = new Schema<PlaylistRecord>(
  {
    owner: { type: Schema.Types.ObjectId, ref: "User", required: true },
    title: { type: String, required: true, trim: true, maxlength: 120 },
    description: { type: String, trim: true, maxlength: 2_000 },
    visibility: { type: String, enum: ["PUBLIC", "UNLISTED", "PRIVATE"], default: "PRIVATE", required: true },
    moderationStatus: { type: String, enum: ["ACTIVE", "HIDDEN"], default: "ACTIVE", select: false },
    tracks: { type: [playlistEntrySchema], default: [] },
    artworkObjectKey: { type: String, select: false },
    revision: { type: Number, default: 0, min: 0, required: true, select: false },
  },
  { timestamps: true, versionKey: false },
);

playlistSchema.index({ owner: 1, updatedAt: -1 });
playlistSchema.index({ visibility: 1, updatedAt: -1 });
playlistSchema.index({ moderationStatus: 1, visibility: 1, updatedAt: -1 });

export const PlaylistModel: Model<PlaylistRecord> = models.Playlist as Model<PlaylistRecord> ??
  model<PlaylistRecord>("Playlist", playlistSchema);
