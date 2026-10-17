import { z } from "zod";
import { catalogLanguages } from "@/lib/validation/catalog";
import { lyricsTranslationLanguages } from "@/lib/validation/submission";
import { instrumentationValues, maxMoodsPerTrack, moodValues } from "@/lib/catalog/sound";
import { recordingTypeValues } from "@/lib/catalog/recording-type";

const reviewNote = z.string().trim().min(10).max(4_000);

export const submissionReviewSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("start") }),
  z.object({ action: z.literal("approve"), reviewNote: z.string().trim().max(4_000).optional() }),
  z.object({ action: z.literal("reject"), reviewNote }),
  z.object({ action: z.literal("request_changes"), reviewNote }),
]);

export const submissionRefineSchema = z.object({
  title: z.string().trim().min(1).max(180).optional(),
  artistName: z.string().trim().min(1).max(120).optional(),
  albumTitle: z.string().trim().max(180).optional(),
  language: z.enum(catalogLanguages).optional(),
  transliteration: z.string().trim().max(300).optional(),
  description: z.string().trim().max(4_000).optional(),
  credits: z.string().trim().max(2_000).optional(),
  lyrics: z.string().trim().max(20_000).optional(),
  translation: z.string().trim().max(20_000).optional(),
  translationLanguage: z.union([z.enum(lyricsTranslationLanguages), z.literal("")]).optional(),
  offlinePermissionDeclaration: z.boolean().optional(),
  downloadPermissionDeclaration: z.boolean().optional(),
  recordingType: z.enum(recordingTypeValues).optional(),
  instrumentation: z.union([z.enum(instrumentationValues), z.literal("")]).optional(),
  moods: z.array(z.enum(moodValues)).max(maxMoodsPerTrack).optional(),
}).strict().refine((value) => Object.values(value).some((field) => field !== undefined), {
  message: "Provide at least one submission field to update.",
});

export const reviewQueueQuerySchema = z.object({
  status: z.enum(["PENDING", "IN_REVIEW", "CHANGES_REQUESTED", "REJECTED", "APPROVED"]).default("PENDING"),
  page: z.coerce.number().int().min(1).max(10_000).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(10),
  q: z.string().trim().max(120).optional(),
});

export type SubmissionReviewInput = z.infer<typeof submissionReviewSchema>;
export type SubmissionRefineInput = z.infer<typeof submissionRefineSchema>;
