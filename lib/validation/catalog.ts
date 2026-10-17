import { z } from "zod";
import { instrumentationValues, moodValues } from "@/lib/catalog/sound";
import { recordingTypeValues } from "@/lib/catalog/recording-type";

export const catalogLanguages = [
  "Arabic",
  "Bengali",
  "English",
  "Malay",
  "Turkish",
  "Urdu",
  "Other",
] as const;

const optionalQuery = z.string().trim().max(120).transform((value) => value || undefined).optional();

export const catalogSearchSchema = z.object({
  q: optionalQuery,
  lyrics: optionalQuery,
  artist: optionalQuery,
  album: optionalQuery,
  language: z.enum(catalogLanguages).or(z.literal("")).transform((value) => value || undefined).optional(),
  releaseFrom: z.iso.date().or(z.literal("")).transform((value) => value || undefined).optional(),
  releaseTo: z.iso.date().or(z.literal("")).transform((value) => value || undefined).optional(),
  recordingType: z.enum(recordingTypeValues).or(z.literal("")).transform((value) => value || undefined).optional(),
  instrumentation: z.enum(instrumentationValues).or(z.literal("")).transform((value) => value || undefined).optional(),
  mood: z.enum(moodValues).or(z.literal("")).transform((value) => value || undefined).optional(),
  sort: z.enum(["recent", "title"]).default("recent"),
  page: z.coerce.number().int().min(1).max(10_000).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(24),
}).refine(
  ({ releaseFrom, releaseTo }) => !releaseFrom || !releaseTo || releaseFrom <= releaseTo,
  { message: "Release start must not be after release end.", path: ["releaseFrom"] },
);

export type CatalogSearch = z.infer<typeof catalogSearchSchema>;

export const escapeRegex = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
