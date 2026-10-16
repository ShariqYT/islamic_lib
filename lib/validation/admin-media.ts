import { z } from "zod";

const objectId = z.string().regex(/^[a-f\d]{24}$/i);
const target = { subject: z.enum(["submissions", "tracks"]), id: objectId };
const file = {
  kind: z.enum(["artwork", "audio"]),
  contentType: z.string().trim().min(3).max(80),
  sizeBytes: z.number().int().min(1).max(104_857_600),
};

export const adminMediaRequestSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("upload-url"), ...target, ...file }).strict(),
  z.object({ action: z.literal("complete"), ...target, ...file, stagingKey: z.string().trim().min(10).max(400) }).strict(),
  z.object({ action: z.literal("remove-artwork"), ...target }).strict(),
]);

export type AdminMediaRequest = z.infer<typeof adminMediaRequestSchema>;
