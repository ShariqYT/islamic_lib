import { z } from "zod";
import { feedbackKinds, feedbackStatuses, feedbackTargetTypes } from "@/lib/feedback/kinds";

export const feedbackInputSchema = z.object({
  kind: z.enum(feedbackKinds),
  target: z.object({
    type: z.enum(feedbackTargetTypes),
    ref: z.string().trim().min(1).max(300),
    label: z.string().trim().min(1).max(200),
  }),
  message: z.string().trim().min(10, "Please describe the problem in at least 10 characters.").max(2_000),
  suggestion: z.string().trim().max(4_000).optional().transform((value) => value || undefined),
  email: z.union([z.email().max(254), z.literal("")]).optional().transform((value) => value || undefined),
  pageUrl: z.string().trim().max(500).optional(),
});

export const feedbackUpdateSchema = z.object({
  status: z.enum(feedbackStatuses),
  adminNote: z.string().trim().max(2_000).optional(),
});

export const feedbackQuerySchema = z.object({
  status: z.enum(feedbackStatuses).default("OPEN"),
  kind: z.union([z.enum(feedbackKinds), z.literal("")]).optional().transform((value) => value || undefined),
  page: z.coerce.number().int().min(1).max(10_000).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(10),
});

export type FeedbackInput = z.infer<typeof feedbackInputSchema>;
