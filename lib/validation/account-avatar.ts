import { z } from "zod";
import { artworkContentTypes } from "@/lib/validation/submission";

export const maxProfileAvatarBytes = 3 * 1024 * 1024;

const imageTypeSchema = z.enum(artworkContentTypes);

export const profileAvatarRequestSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("prepare"),
    contentType: imageTypeSchema,
    sizeBytes: z.number().int().min(8).max(maxProfileAvatarBytes),
  }).strict(),
  z.object({
    action: z.literal("complete"),
    objectKey: z.string().min(1).max(160),
    contentType: imageTypeSchema,
    sizeBytes: z.number().int().min(8).max(maxProfileAvatarBytes),
  }).strict(),
]);

export type ProfileAvatarRequest = z.infer<typeof profileAvatarRequestSchema>;
