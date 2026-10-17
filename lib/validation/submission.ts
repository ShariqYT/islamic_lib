import { z } from "zod";
import { catalogLanguages } from "@/lib/validation/catalog";
import { instrumentationValues, maxMoodsPerTrack, moodValues } from "@/lib/catalog/sound";
import { recordingTypeValues } from "@/lib/catalog/recording-type";

export const maxSubmissionAudioBytes = 100 * 1024 * 1024;
export const maxSubmissionArtworkBytes = 5 * 1024 * 1024;

export const artworkContentTypes = ["image/jpeg", "image/png", "image/webp"] as const;
export const lyricsTranslationLanguages = ["English", "Hindi", "Urdu", "Bengali", "Other"] as const;
const artworkExtensionByType: Record<(typeof artworkContentTypes)[number], readonly string[]> = {
  "image/jpeg": [".jpg", ".jpeg"],
  "image/png": [".png"],
  "image/webp": [".webp"],
};

export const audioContentTypes = [
  "audio/aac",
  "audio/flac",
  "audio/mp4",
  "audio/mpeg",
  "audio/ogg",
  "audio/wav",
  "audio/webm",
] as const;

const extensionByType: Record<(typeof audioContentTypes)[number], readonly string[]> = {
  "audio/aac": [".aac"],
  "audio/flac": [".flac"],
  "audio/mp4": [".m4a", ".mp4"],
  "audio/mpeg": [".mp3"],
  "audio/ogg": [".ogg", ".oga", ".opus"],
  "audio/wav": [".wav"],
  "audio/webm": [".webm"],
};

export const submissionUploadSchema = z.object({
  title: z.string().trim().min(1).max(180),
  artistName: z.string().trim().min(1).max(120),
  albumTitle: z.string().trim().max(180).optional(),
  language: z.enum(catalogLanguages),
  transliteration: z.string().trim().max(300).optional(),
  description: z.string().trim().max(4_000).optional(),
  credits: z.string().trim().max(2_000).optional(),
  lyrics: z.string().trim().max(20_000).optional(),
  translation: z.string().trim().max(20_000).optional(),
  translationLanguage: z.enum(lyricsTranslationLanguages).optional(),
  recordingType: z.enum(recordingTypeValues).default("NASHEED"),
  instrumentation: z.enum(instrumentationValues).optional(),
  moods: z.array(z.enum(moodValues)).max(maxMoodsPerTrack).default([]),
  rightsDeclaration: z.literal(true),
  offlinePermissionDeclaration: z.boolean().default(false),
  downloadPermissionDeclaration: z.boolean().default(false),
  audio: z.object({
    filename: z.string().trim().min(1).max(255),
    contentType: z.enum(audioContentTypes),
    sizeBytes: z.number().int().min(8_192).max(maxSubmissionAudioBytes),
  }),
  artwork: z.object({
    filename: z.string().trim().min(1).max(255),
    contentType: z.enum(artworkContentTypes),
    sizeBytes: z.number().int().min(8).max(maxSubmissionArtworkBytes),
  }).optional(),
}).superRefine((input, context) => {
  const filename = input.audio.filename.toLowerCase();
  if (!extensionByType[input.audio.contentType].some((extension) => filename.endsWith(extension))) {
    context.addIssue({ code: "custom", path: ["audio", "filename"], message: "Use a filename extension that matches the audio format." });
  }
  if (input.artwork) {
    const artworkFilename = input.artwork.filename.toLowerCase();
    if (!artworkExtensionByType[input.artwork.contentType].some((extension) => artworkFilename.endsWith(extension))) {
      context.addIssue({ code: "custom", path: ["artwork", "filename"], message: "Use a filename extension that matches the artwork format." });
    }
  }
});

export type SubmissionUpload = z.infer<typeof submissionUploadSchema>;

export function hasSupportedAudioSignature(contentType: (typeof audioContentTypes)[number], bytes: Uint8Array) {
  if (contentType === "audio/mpeg") {
    return bytes.length >= 3 && (
      (bytes[0] === 0x49 && bytes[1] === 0x44 && bytes[2] === 0x33) ||
      (bytes[0] === 0xff && (bytes[1] & 0xe0) === 0xe0)
    );
  }
  if (contentType === "audio/aac") return bytes.length >= 2 && bytes[0] === 0xff && (bytes[1] & 0xf6) === 0xf0;
  if (contentType === "audio/flac") return ascii(bytes, 0, "fLaC");
  if (contentType === "audio/mp4") return bytes.length >= 12 && ascii(bytes, 4, "ftyp");
  if (contentType === "audio/ogg") return ascii(bytes, 0, "OggS");
  if (contentType === "audio/wav") return ascii(bytes, 0, "RIFF") && ascii(bytes, 8, "WAVE");
  return bytes.length >= 4 && bytes[0] === 0x1a && bytes[1] === 0x45 && bytes[2] === 0xdf && bytes[3] === 0xa3;
}

export function hasSupportedArtworkSignature(contentType: (typeof artworkContentTypes)[number], bytes: Uint8Array) {
  if (contentType === "image/jpeg") return bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  if (contentType === "image/png") return ascii(bytes, 0, "\x89PNG\r\n\x1a\n");
  return bytes.length >= 12 && ascii(bytes, 0, "RIFF") && ascii(bytes, 8, "WEBP");
}

function ascii(bytes: Uint8Array, offset: number, value: string) {
  return [...value].every((character, index) => bytes[offset + index] === character.charCodeAt(0));
}
