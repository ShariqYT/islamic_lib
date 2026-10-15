import { createHash } from "node:crypto";
import { connectToDatabase } from "@/lib/db/connect";
import { consumeAuthAttempt } from "@/lib/auth/rate-limit";
import { sameOriginFailureResponse } from "@/lib/auth/same-origin";
import { hashPassword } from "@/lib/auth/password";
import { sendPasswordChangedEmail } from "@/lib/email/verification";
import { passwordResetCompletionSchema } from "@/lib/validation/auth";
import { UserModel } from "@/models/user";

export async function POST(request: Request) {
  const originFailure = sameOriginFailureResponse(request);
  if (originFailure) return originFailure;
  const rawBody = await request.json().catch(() => null);
  const parsed = passwordResetCompletionSchema.safeParse(rawBody);
  if (!parsed.success) {
    return Response.json({ error: "The link or new password is invalid." }, { status: 400 });
  }

  const tokenHash = createHash("sha256").update(parsed.data.token).digest("hex");

  try {
    const allowed = await consumeAuthAttempt({
      purpose: "password-reset",
      email: tokenHash,
      request,
      limit: 10,
      windowSeconds: 15 * 60,
    });
    if (!allowed) return Response.json({ error: "Please wait before trying again." }, { status: 429 });

    await connectToDatabase();
    const passwordHash = await hashPassword(parsed.data.password);
    const user = await UserModel.findOneAndUpdate(
      {
        passwordResetTokenHash: tokenHash,
        passwordResetExpiresAt: { $gt: new Date() },
        emailVerifiedAt: { $ne: null },
        status: "ACTIVE",
      },
      {
        $set: { passwordHash },
        $inc: { sessionVersion: 1 },
        $unset: { passwordResetTokenHash: 1, passwordResetExpiresAt: 1 },
      },
      { returnDocument: "after", projection: { email: 1, name: 1 } },
    );

    if (!user) return Response.json({ error: "The link or new password is invalid." }, { status: 400 });

    try {
      await sendPasswordChangedEmail({ email: user.email, name: user.name });
    } catch {
      // The password and session revocation are already committed.
    }

    return Response.json({ message: "Password updated. Sign in with your new password." }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return Response.json({ error: "Password reset is temporarily unavailable." }, { status: 503 });
  }
}
