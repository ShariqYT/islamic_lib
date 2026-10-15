import { createHash, randomBytes } from "node:crypto";
import { connectToDatabase } from "@/lib/db/connect";
import { consumeAuthAttempt } from "@/lib/auth/rate-limit";
import { sameOriginFailureResponse } from "@/lib/auth/same-origin";
import { getSmtpConfiguration, sendPasswordResetEmail } from "@/lib/email/verification";
import { passwordResetRequestSchema } from "@/lib/validation/auth";
import { NotificationModel } from "@/models/notification";
import { UserModel } from "@/models/user";

const genericMessage = "If an active, verified account matches this address, a reset link will be sent.";

export async function POST(request: Request) {
  const originFailure = sameOriginFailureResponse(request);
  if (originFailure) return originFailure;
  const rawBody = await request.json().catch(() => null);
  const parsed = passwordResetRequestSchema.safeParse(rawBody);
  if (!parsed.success) return Response.json({ error: "Enter a valid email address." }, { status: 400 });

  try {
    getSmtpConfiguration();
    const allowed = await consumeAuthAttempt({
      purpose: "password-reset",
      email: parsed.data.email,
      request,
      limit: 5,
      windowSeconds: 60 * 60,
    });
    if (!allowed) return Response.json({ message: genericMessage }, { status: 202, headers: { "Cache-Control": "no-store" } });

    await connectToDatabase();
    const user = await UserModel.findOne({ email: parsed.data.email, status: "ACTIVE", emailVerifiedAt: { $ne: null } });
    if (!user) return Response.json({ message: genericMessage }, { status: 202, headers: { "Cache-Control": "no-store" } });

    const token = randomBytes(32).toString("base64url");
    const tokenHash = createHash("sha256").update(token).digest("hex");
    const expiresAt = new Date(Date.now() + 30 * 60 * 1000);
    user.passwordResetTokenHash = tokenHash;
    user.passwordResetExpiresAt = expiresAt;
    await user.save();

    const notification = await NotificationModel.findOneAndUpdate(
      { user: user._id, dedupeKey: `password-reset:${tokenHash}` },
      {
        $setOnInsert: {
          user: user._id,
          kind: "SECURITY_ALERT",
          title: "Password reset requested",
          body: "A password reset link was requested for your account.",
          dedupeKey: `password-reset:${tokenHash}`,
          emailState: "QUEUED",
        },
      },
      { upsert: true, returnDocument: "after" },
    );

    try {
      await sendPasswordResetEmail({ email: user.email, name: user.name, token });
      await NotificationModel.updateOne({ _id: notification._id }, { $set: { emailState: "SENT" }, $inc: { emailAttemptCount: 1 } });
    } catch {
      await NotificationModel.updateOne({ _id: notification._id }, { $set: { emailState: "FAILED" }, $inc: { emailAttemptCount: 1 } });
    }

    return Response.json({ message: genericMessage }, { status: 202, headers: { "Cache-Control": "no-store" } });
  } catch {
    return Response.json({ error: "Password reset is temporarily unavailable." }, { status: 503 });
  }
}
