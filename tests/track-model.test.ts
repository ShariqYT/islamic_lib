import { describe, expect, it } from "vitest";
import mongoose, { Types } from "mongoose";
import { TrackModel } from "@/models/track";

const validTrack = () => ({
  title: "Ya Nabi",
  slug: "ya-nabi",
  primaryArtist: new Types.ObjectId(),
  featuredArtists: [],
  language: "Arabic",
  durationSeconds: 214,
  mediaObjectKey: "private/submissions/track-1/audio.mp3",
  status: "DRAFT",
  rightsDeclaredBy: new Types.ObjectId(),
  rightsDeclaration: true,
});

describe("TrackModel", () => {
  it("defaults new catalog records to unpublished draft state", async () => {
    const track = new TrackModel({ ...validTrack(), status: undefined });
    expect(track.status).toBe("DRAFT");
    expect(track.recordingType).toBe("NASHEED");
    await expect(track.validate()).resolves.toBeUndefined();
  });

  it("does not permit offline downloads by default", () => {
    expect(new TrackModel(validTrack()).offlineAllowed).toBe(false);
  });

  it("requires a rights declaration and bounded duration", async () => {
    const track = new TrackModel({ ...validTrack(), rightsDeclaration: false, durationSeconds: 0 });
    const error = await track.validate().catch((validationError: unknown) => validationError);
    expect(error).toBeInstanceOf(mongoose.Error.ValidationError);
    if (error instanceof mongoose.Error.ValidationError) {
      expect(error.errors.rightsDeclaration).toBeDefined();
      expect(error.errors.durationSeconds).toBeDefined();
    }
  });

  it("does not select private media object keys by default", () => {
    expect(TrackModel.schema.path("mediaObjectKey").options.select).toBe(false);
    expect(TrackModel.schema.path("artworkObjectKey").options.select).toBe(false);
  });
});
