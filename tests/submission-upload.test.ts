import { describe, expect, it } from "vitest";
import {
  hasSupportedAudioSignature,
  hasSupportedArtworkSignature,
  maxSubmissionAudioBytes,
  maxSubmissionArtworkBytes,
  submissionUploadSchema,
} from "@/lib/validation/submission";
import { readValidatedAudioDuration } from "@/lib/storage/audio-duration";
import { Readable } from "node:stream";
import { submissionReviewSchema } from "@/lib/validation/submission-review";

const validSubmission = {
  title: "A quiet morning",
  artistName: "Example Artist",
  language: "Arabic",
  rightsDeclaration: true,
  audio: { filename: "morning.mp3", contentType: "audio/mpeg", sizeBytes: 24_000 },
};

describe("submission upload validation", () => {
  it("accepts bounded metadata with a matching supported extension", () => {
    expect(submissionUploadSchema.safeParse(validSubmission).success).toBe(true);
  });

  it("defaults the recording type to nasheed and accepts naats without restricting sound metadata", () => {
    expect(submissionUploadSchema.parse(validSubmission).recordingType).toBe("NASHEED");
    const naat = submissionUploadSchema.parse({ ...validSubmission, recordingType: "NAAT", instrumentation: "INSTRUMENTS" });
    expect(naat).toMatchObject({ recordingType: "NAAT", instrumentation: "INSTRUMENTS" });
  });

  it("keeps offline-download permission opt-in", () => {
    expect(submissionUploadSchema.parse(validSubmission).offlinePermissionDeclaration).toBe(false);
    expect(submissionUploadSchema.parse({ ...validSubmission, offlinePermissionDeclaration: true }).offlinePermissionDeclaration).toBe(true);
  });

  it("rejects a mismatched extension, false rights declaration, or oversized object", () => {
    expect(submissionUploadSchema.safeParse({
      ...validSubmission,
      audio: { ...validSubmission.audio, filename: "morning.wav" },
    }).success).toBe(false);
    expect(submissionUploadSchema.safeParse({ ...validSubmission, rightsDeclaration: false }).success).toBe(false);
    expect(submissionUploadSchema.safeParse({
      ...validSubmission,
      audio: { ...validSubmission.audio, sizeBytes: maxSubmissionAudioBytes + 1 },
    }).success).toBe(false);
  });

  it("checks actual audio signatures instead of trusting the submitted content type", () => {
    expect(hasSupportedAudioSignature("audio/mpeg", Uint8Array.from([0x49, 0x44, 0x33, 0x04]))).toBe(true);
    expect(hasSupportedAudioSignature("audio/wav", Uint8Array.from([0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x41, 0x56, 0x45]))).toBe(true);
    expect(hasSupportedAudioSignature("audio/flac", Uint8Array.from([0x4f, 0x67, 0x67, 0x53]))).toBe(false);
  });

  it("accepts optional JPEG, PNG, and WebP artwork within the size bound", () => {
    for (const artwork of [
      { filename: "cover.jpg", contentType: "image/jpeg", sizeBytes: 80_000 },
      { filename: "cover.png", contentType: "image/png", sizeBytes: 80_000 },
      { filename: "cover.webp", contentType: "image/webp", sizeBytes: 80_000 },
    ]) {
      expect(submissionUploadSchema.safeParse({ ...validSubmission, artwork }).success).toBe(true);
    }
    expect(submissionUploadSchema.safeParse({
      ...validSubmission,
      artwork: { filename: "cover.png", contentType: "image/png", sizeBytes: maxSubmissionArtworkBytes + 1 },
    }).success).toBe(false);
    expect(submissionUploadSchema.safeParse({
      ...validSubmission,
      artwork: { filename: "cover.jpg", contentType: "image/png", sizeBytes: 80_000 },
    }).success).toBe(false);
  });

  it("checks image signatures against their declared type", () => {
    expect(hasSupportedArtworkSignature("image/jpeg", Uint8Array.from([0xff, 0xd8, 0xff, 0xe0]))).toBe(true);
    expect(hasSupportedArtworkSignature("image/png", Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))).toBe(true);
    expect(hasSupportedArtworkSignature("image/webp", Uint8Array.from([0x52, 0x49, 0x46, 0x46, 1, 2, 3, 4, 0x57, 0x45, 0x42, 0x50]))).toBe(true);
    expect(hasSupportedArtworkSignature("image/png", Uint8Array.from([0xff, 0xd8, 0xff]))).toBe(false);
  });

  it("reads duration from WAV bytes instead of trusting a submitted value", async () => {
    const audio = Buffer.concat([wavHeader(8_000), Buffer.alloc(8_000)]);
    const duration = await readValidatedAudioDuration({
      stream: Readable.from([audio], { objectMode: false }),
      contentType: "audio/wav",
      contentLength: audio.byteLength,
    });
    expect(duration).toBe(1);
  });

  it("requires reviewer notes for rejection and changes while allowing approval without a note", () => {
    expect(submissionReviewSchema.safeParse({ action: "approve" }).success).toBe(true);
    expect(submissionReviewSchema.safeParse({ action: "reject", reviewNote: "Too short" }).success).toBe(false);
    expect(submissionReviewSchema.safeParse({ action: "request_changes", reviewNote: "Please clarify the rights owner." }).success).toBe(true);
  });
});

function wavHeader(dataBytes: number) {
  const header = Buffer.alloc(44);
  header.write("RIFF", 0);
  header.writeUInt32LE(dataBytes + 36, 4);
  header.write("WAVE", 8);
  header.write("fmt ", 12);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(1, 22);
  header.writeUInt32LE(8_000, 24);
  header.writeUInt32LE(8_000, 28);
  header.writeUInt16LE(1, 32);
  header.writeUInt16LE(8, 34);
  header.write("data", 36);
  header.writeUInt32LE(dataBytes, 40);
  return header;
}
