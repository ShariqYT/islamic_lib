import "server-only";
import { createHmac, randomInt } from "node:crypto";

export const verificationCodeLength = 8;
export const verificationCodeTtlMs = 10 * 60 * 1000;

export function createVerificationCode() {
  return randomInt(0, 100_000_000).toString().padStart(verificationCodeLength, "0");
}

export function hashVerificationCode(email: string, code: string) {
  const secret = process.env.AUTH_SECRET?.trim();
  if (!secret) throw new Error("Email verification is not configured.");

  return createHmac("sha256", secret)
    .update(`email-verification:${email.trim().toLowerCase()}:${code}`)
    .digest("hex");
}
