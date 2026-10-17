import { z } from "zod";
import { catalogLanguages } from "@/lib/validation/catalog";
import { lyricsTranslationLanguages } from "@/lib/validation/submission";
import { instrumentationValues, maxMoodsPerTrack, moodValues } from "@/lib/catalog/sound";
import { recordingTypeValues } from "@/lib/catalog/recording-type";

const statusSchema = z.enum(["DRAFT", "PUBLISHED", "HIDDEN"]);
const releaseDateSchema = z.union([z.iso.date(), z.literal(""), z.null()]).optional();

function hasFields(value: Record<string, unknown>) {
  return Object.values(value).some((field) => field !== undefined);
}

export const adminArtistCreateSchema = z.object({
  name: z.string().trim().min(2).max(120),
  aliases: z.array(z.string().trim().min(1).max(120)).max(30).default([]),
  biography: z.string().trim().max(4_000).optional(),
}).strict();

export const adminAlbumCreateSchema = z.object({
  title: z.string().trim().min(1).max(180),
  primaryArtistId: z.string().regex(/^[a-f\d]{24}$/i),
  releaseDate: releaseDateSchema,
}).strict();

export const adminArtistUpdateSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  aliases: z.array(z.string().trim().min(1).max(120)).max(30).optional(),
  biography: z.string().trim().max(4_000).optional(),
  status: statusSchema.optional(),
}).strict().refine(hasFields, { message: "Provide at least one artist field to update." });

export const adminAlbumUpdateSchema = z.object({
  title: z.string().trim().min(1).max(180).optional(),
  releaseDate: releaseDateSchema,
  status: statusSchema.optional(),
}).strict().refine(hasFields, { message: "Provide at least one album field to update." });

export const adminTrackUpdateSchema = z.object({
  slug: z.string().trim().min(1).max(200).regex(/^[\p{L}\p{N}\p{M}]+(?:-[\p{L}\p{N}\p{M}]+)*$/u, "Use letters, numbers and single hyphens.").transform((value) => value.normalize("NFC").toLowerCase()).optional(),
  title: z.string().trim().min(1).max(180).optional(),
  transliteration: z.string().trim().max(300).optional(),
  description: z.string().trim().max(4_000).optional(),
  credits: z.string().trim().max(2_000).optional(),
  language: z.enum(catalogLanguages).optional(),
  releaseDate: releaseDateSchema,
  primaryArtistId: z.string().regex(/^[a-f\d]{24}$/i).optional(),
  albumId: z.union([z.string().regex(/^[a-f\d]{24}$/i), z.literal(""), z.null()]).optional(),
  lyrics: z.string().trim().max(20_000).optional(),
  translation: z.string().trim().max(20_000).optional(),
  translationLanguage: z.union([z.enum(lyricsTranslationLanguages), z.literal("")]).optional(),
  status: statusSchema.optional(),
  offlineAllowed: z.boolean().optional(),
  downloadAllowed: z.boolean().optional(),
  recordingType: z.enum(recordingTypeValues).optional(),
  instrumentation: z.union([z.enum(instrumentationValues), z.literal(""), z.null()]).optional(),
  moods: z.array(z.enum(moodValues)).max(maxMoodsPerTrack).optional(),
}).strict().refine(hasFields, { message: "Provide at least one track field to update." });
