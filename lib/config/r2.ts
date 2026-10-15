import "server-only";
import { z } from "zod";

const r2EnvironmentSchema = z.object({
  accountId: z.string().trim().min(1),
  accessKeyId: z.string().trim().min(1),
  secretAccessKey: z.string().min(1),
  bucketName: z.string().trim().min(1),
  endpoint: z.string().url().refine((value) => value.startsWith("https://")),
});

export class StorageConfigurationError extends Error {
  constructor() {
    super("Cloudflare R2 is not configured.");
    this.name = "StorageConfigurationError";
  }
}

export function getR2Environment() {
  const accountId = process.env.R2_ACCOUNT_ID?.trim() ?? "";
  const parsed = r2EnvironmentSchema.safeParse({
    accountId,
    accessKeyId: process.env.R2_ACCESS_KEY_ID,
    secretAccessKey: process.env.R2_SECRET_ACCESS_KEY,
    bucketName: process.env.R2_BUCKET_NAME,
    endpoint: process.env.R2_ENDPOINT?.trim() || `https://${accountId}.r2.cloudflarestorage.com`,
  });
  if (!parsed.success) throw new StorageConfigurationError();
  return parsed.data;
}
