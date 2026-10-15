import { z } from "zod";

const safeWebUrl = z.string().trim().url().max(500).refine((value) => {
  try { return new URL(value).protocol === "https:"; } catch { return false; }
}, "Use an HTTPS address.");

const optionalText = (max: number) => z.string().trim().max(max).transform((value) => value || undefined).optional();

export const creatorProfileSchema = z.object({
  displayName: z.string().trim().min(1).max(120),
  biography: optionalText(4_000),
  websiteUrl: z.union([safeWebUrl, z.literal("")]).optional().transform((value) => value || undefined),
  socialLinks: z.array(safeWebUrl).max(10).default([]),
});

export const creatorProfileStatusSchema = z.object({ status: z.enum(["VERIFIED", "SUSPENDED"]) });
export type CreatorProfileInput = z.infer<typeof creatorProfileSchema>;
