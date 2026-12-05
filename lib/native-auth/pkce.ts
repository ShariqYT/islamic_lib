import { createHash, randomBytes, timingSafeEqual } from "node:crypto";

export const nativeClientId = "islamiclib-player";
export const nativeRedirectUri = "islamiclib-player://auth/callback";
export const nativeClientPermissions = [
  "catalog:read",
  "account:manage-own",
  "library:manage-own",
] as const;

export function randomOpaqueToken(bytes = 32) {
  return randomBytes(bytes).toString("base64url");
}

export function hashOpaqueToken(token: string) {
  return createHash("sha256").update(token, "utf8").digest("hex");
}

export function pkceChallenge(verifier: string) {
  return createHash("sha256").update(verifier, "utf8").digest("base64url");
}

export function isValidPkceVerifier(verifier: string) {
  return /^[A-Za-z0-9._~-]{43,128}$/.test(verifier);
}

export function isValidPkceChallenge(challenge: string) {
  return /^[A-Za-z0-9_-]{43}$/.test(challenge);
}

export function constantTimeTextEqual(left: string, right: string) {
  const leftBuffer = Buffer.from(left, "utf8");
  const rightBuffer = Buffer.from(right, "utf8");
  return (
    leftBuffer.length === rightBuffer.length &&
    timingSafeEqual(leftBuffer, rightBuffer)
  );
}
