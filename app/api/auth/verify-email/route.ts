import { createHash, timingSafeEqual } from "node:crypto";
import { connectToDatabase } from "@/lib/db/connect";
import { consumeAuthAttempt } from "@/lib/auth/rate-limit";
import { hashVerificationCode } from "@/lib/auth/verification-code";
import { sameOriginFailureResponse } from "@/lib/auth/same-origin";
import {
  emailVerificationCodeSchema,
  verificationTokenSchema,
} from "@/lib/validation/auth";
import { UserModel } from "@/models/user";

function jsonResponse(body: { message?: string; error?: string }, status = 200) {
  return Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
}

async function verifyLegacyToken(token: unknown, request: Request) {
  const parsed = verificationTokenSchema.safeParse(token);
  if (!parsed.success) return jsonResponse({ error: "This verification link is invalid or expired." }, 400);

  const tokenHash = createHash("sha256").update(parsed.data).digest("hex");
  const allowed = await consumeAuthAttempt({
    purpose: "verification",
    email: tokenHash,
    request,
    limit: 20,
    windowSeconds: 15 * 60,
  });
  if (!allowed) return jsonResponse({ error: "Please wait before trying again." }, 429);

  const result = await UserModel.updateOne(
    {
      verificationTokenHash: tokenHash,
      verificationExpiresAt: { $gt: new Date() },
      emailVerifiedAt: null,
      status: "ACTIVE",
    },
    {
      $set: { emailVerifiedAt: new Date() },
      $unset: { verificationTokenHash: 1, verificationCodeHash: 1, verificationExpiresAt: 1 },
    },
  );

  if (result.modifiedCount !== 1) {
    return jsonResponse({ error: "This verification link is invalid or expired." }, 400);
  }
  return jsonResponse({ message: "Email verified. You can now sign in." });
}

async function verifyCode(value: unknown, request: Request) {
  const parsed = emailVerificationCodeSchema.safeParse(value);
  if (!parsed.success) {
    return jsonResponse({ error: "Enter the email address and 8-digit code from your verification email." }, 400);
  }

  const allowed = await consumeAuthAttempt({
    purpose: "verification-code",
    email: parsed.data.email,
    request,
    limit: 20,
    windowSeconds: 15 * 60,
  });
  if (!allowed) return jsonResponse({ error: "Too many code attempts. Please wait 15 minutes before trying again." }, 429);

  const lookupAt = new Date();
  const user = await UserModel.findOne({
    email: parsed.data.email,
    verificationExpiresAt: { $gt: lookupAt },
    emailVerifiedAt: null,
    status: "ACTIVE",
  }).select("+verificationCodeHash +verificationExpiresAt").lean();
  if (!user?.verificationCodeHash) {
    return jsonResponse({ error: "That code is invalid or expired. Request a new one to continue." }, 400);
  }

  const codeAttemptsAllowed = await consumeAuthAttempt({
    purpose: "verification-code",
    email: `${parsed.data.email}:${user.verificationCodeHash}`,
    request,
    limit: 5,
    windowSeconds: 10 * 60,
  });
  if (!codeAttemptsAllowed) return jsonResponse({ error: "Too many attempts for this code. Request a new one to continue." }, 429);

  const codeHash = hashVerificationCode(parsed.data.email, parsed.data.code);
  const expectedHash = Buffer.from(codeHash, "hex");
  const storedHash = Buffer.from(user.verificationCodeHash, "hex");
  const matches = expectedHash.length === storedHash.length && timingSafeEqual(expectedHash, storedHash);
  if (!matches) return jsonResponse({ error: "That code is invalid or expired. Request a new one to continue." }, 400);

  const now = new Date();
  const result = await UserModel.updateOne(
    {
      _id: user._id,
      verificationCodeHash: user.verificationCodeHash,
      verificationExpiresAt: { $gt: now },
      emailVerifiedAt: null,
      status: "ACTIVE",
    },
    {
      $set: { emailVerifiedAt: now },
      $unset: { verificationCodeHash: 1, verificationTokenHash: 1, verificationExpiresAt: 1 },
    },
  );

  if (result.modifiedCount !== 1) {
    return jsonResponse({ error: "That code is invalid or expired. Request a new one to continue." }, 400);
  }
  return jsonResponse({ message: "Email verified. You can now sign in." });
}

export async function POST(request: Request) {
  const originFailure = sameOriginFailureResponse(request);
  if (originFailure) return originFailure;

  const body = await request.json().catch(() => null) as { token?: unknown } | null;
  try {
    await connectToDatabase();
    if (body && typeof body === "object" && "token" in body) {
      return await verifyLegacyToken(body.token, request);
    }
    return await verifyCode(body, request);
  } catch {
    return jsonResponse({ error: "Email verification is temporarily unavailable." }, 503);
  }
}
