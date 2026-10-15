import { connectToDatabase } from "@/lib/db/connect";
import { consumeAuthAttempt } from "@/lib/auth/rate-limit";
import { createVerificationCode, hashVerificationCode, verificationCodeTtlMs } from "@/lib/auth/verification-code";
import { sameOriginFailureResponse } from "@/lib/auth/same-origin";
import { getSmtpConfiguration, sendVerificationCodeEmail } from "@/lib/email/verification";
import { verificationCodeResendSchema } from "@/lib/validation/auth";
import { UserModel } from "@/models/user";

const genericMessage = "If an account with this address needs verification, a fresh code has been sent.";

export async function POST(request: Request) {
  const originFailure = sameOriginFailureResponse(request);
  if (originFailure) return originFailure;

  const body = await request.json().catch(() => null);
  const parsed = verificationCodeResendSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json({ error: "Enter a valid email address." }, { status: 400, headers: { "Cache-Control": "no-store" } });
  }

  try {
    getSmtpConfiguration();
    const allowed = await consumeAuthAttempt({
      purpose: "verification-resend",
      email: parsed.data.email,
      request,
      limit: 3,
      windowSeconds: 15 * 60,
    });
    if (!allowed) {
      return Response.json({ error: "Please wait before requesting another code." }, { status: 429, headers: { "Cache-Control": "no-store" } });
    }

    await connectToDatabase();
    const user = await UserModel.findOne({
      email: parsed.data.email,
      status: "ACTIVE",
      emailVerifiedAt: null,
    }).select("email name").lean();

    if (user) {
      const code = createVerificationCode();
      const codeHash = hashVerificationCode(user.email, code);
      const result = await UserModel.updateOne(
        { _id: user._id, status: "ACTIVE", emailVerifiedAt: null },
        {
          $set: {
            verificationCodeHash: codeHash,
            verificationExpiresAt: new Date(Date.now() + verificationCodeTtlMs),
          },
          $unset: { verificationTokenHash: 1 },
        },
      );

      if (result.modifiedCount === 1) {
        try {
          await sendVerificationCodeEmail({ email: user.email, name: user.name, code });
        } catch {
          // Keep the response generic so account existence is not exposed.
        }
      }
    }

    return Response.json({ message: genericMessage }, { status: 202, headers: { "Cache-Control": "no-store" } });
  } catch {
    return Response.json({ error: "Email verification is temporarily unavailable." }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}
