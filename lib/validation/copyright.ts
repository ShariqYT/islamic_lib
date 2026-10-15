import { z } from "zod";
import { objectIdSchema } from "@/lib/validation/library";

const emailSchema = z.string().trim().max(254).pipe(z.email()).transform((email) => email.toLowerCase());
export const maxCopyrightEvidenceBytes = 10 * 1024 * 1024;
export const copyrightEvidenceTypes = ["application/pdf", "image/jpeg", "image/png"] as const;

const evidenceExtensions: Record<(typeof copyrightEvidenceTypes)[number], readonly string[]> = {
  "application/pdf": [".pdf"],
  "image/jpeg": [".jpg", ".jpeg"],
  "image/png": [".png"],
};

export const copyrightEvidenceSchema = z.object({
  filename: z.string().trim().min(1).max(255),
  contentType: z.enum(copyrightEvidenceTypes),
  sizeBytes: z.number().int().min(8).max(maxCopyrightEvidenceBytes),
}).superRefine(({ filename, contentType }, context) => {
  if (!evidenceExtensions[contentType].some((extension) => filename.toLowerCase().endsWith(extension))) {
    context.addIssue({ code: "custom", path: ["filename"], message: "Use a file extension that matches the evidence format." });
  }
});

export const copyrightReportSchema = z.object({
  trackId: objectIdSchema.optional(),
  claimantName: z.string().trim().min(2).max(160),
  claimantEmail: emailSchema,
  workDescription: z.string().trim().min(20).max(4_000),
  claimOfAuthority: z.literal(true),
  evidence: copyrightEvidenceSchema.optional(),
}).strict();

export function hasSupportedEvidenceSignature(contentType: (typeof copyrightEvidenceTypes)[number], bytes: Uint8Array) {
  if (contentType === "application/pdf") return bytes.length >= 5 && bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46 && bytes[4] === 0x2d;
  if (contentType === "image/png") return bytes.length >= 8 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47 && bytes[4] === 0x0d && bytes[5] === 0x0a && bytes[6] === 0x1a && bytes[7] === 0x0a;
  return bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
}

export const copyrightReviewSchema = z.object({
  action: z.enum(["start", "takedown", "reject", "resolve"]),
  resolutionNote: z.string().trim().max(4_000).optional(),
}).strict().superRefine(({ action, resolutionNote }, context) => {
  if (action !== "start" && (!resolutionNote || resolutionNote.length < 10)) {
    context.addIssue({ code: "custom", path: ["resolutionNote"], message: "Add a note of at least 10 characters for the decision." });
  }
});

export type CopyrightReviewInput = z.infer<typeof copyrightReviewSchema>;
