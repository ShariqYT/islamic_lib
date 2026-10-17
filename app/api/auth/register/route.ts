import { connectToDatabase } from "@/lib/db/connect";
import { consumeAuthAttempt } from "@/lib/auth/rate-limit";
import { sameOriginFailureResponse } from "@/lib/auth/same-origin";
import { hashPassword } from "@/lib/auth/password";
import { createVerificationCode, hashVerificationCode, verificationCodeTtlMs } from "@/lib/auth/verification-code";
import { EmailConfigurationError, getSmtpConfiguration, sendVerificationCodeEmail } from "@/lib/email/verification";
import { registrationSchema } from "@/lib/validation/auth";
import { NotificationModel } from "@/models/notification";
import { UserModel } from "@/models/user";

const genericMessage = "If this address needs verification, a one-time code has been sent. It expires in 10 minutes.";

export async function POST(request: Request) {
  const originFailure = sameOriginFailureResponse(request);
  if (originFailure) return originFailure;
  const rawBody = await request.json().catch(() => null);
  const parsed = registrationSchema.safeParse(rawBody);
  if (!parsed.success) {
    return Response.json(
      { error: "Check the name, email, and password fields.", fields: parsed.error.flatten().fieldErrors },
      { status: 400 },
    );
  }

  try {
    getSmtpConfiguration();
    const allowed = await consumeAuthAttempt({
      purpose: "register",
      email: parsed.data.email,
      request,
      limit: 5,
      windowSeconds: 60 * 60,
    });
    if (!allowed) return Response.json({ error: "Please wait before trying again." }, { status: 429 });

    await connectToDatabase();
    const existingUser = await UserModel.findOne({ email: parsed.data.email }).select("+verificationCodeHash +verificationExpiresAt");
    if (existingUser && (existingUser.status !== "ACTIVE" || existingUser.emailVerifiedAt)) {
      return Response.json({ message: genericMessage }, { status: 202, headers: { "Cache-Control": "no-store" } });
    }

    if (existingUser?.verificationCodeHash && existingUser.verificationExpiresAt && existingUser.verificationExpiresAt.getTime() > Date.now()) {
      const previousDelivery = await NotificationModel.findOne({
        user: existingUser._id,
        dedupeKey: `verify:${existingUser.verificationCodeHash}`,
      }).select("emailState").lean();
      if (previousDelivery && ["QUEUED", "SENDING", "SENT"].includes(previousDelivery.emailState)) {
        return Response.json({ message: genericMessage }, { status: 202, headers: { "Cache-Control": "no-store" } });
      }
    }

    const code = createVerificationCode();
    const codeHash = hashVerificationCode(parsed.data.email, code);
    const expiresAt = new Date(Date.now() + verificationCodeTtlMs);
    let user = existingUser;

    if (user) {
      user.verificationTokenHash = undefined;
      user.verificationCodeHash = codeHash;
      user.verificationExpiresAt = expiresAt;
      await user.save();
    } else {
      user = await UserModel.create({
        email: parsed.data.email,
        name: parsed.data.name,
        passwordHash: await hashPassword(parsed.data.password),
        verificationCodeHash: codeHash,
        verificationExpiresAt: expiresAt,
      });
    }

    const notification = await NotificationModel.findOneAndUpdate(
      { user: user._id, dedupeKey: `verify:${codeHash}` },
      {
        $setOnInsert: {
          user: user._id,
          kind: "SYSTEM",
          title: "Verify your email",
          body: "Use the one-time code sent to your email address to activate your account.",
          dedupeKey: `verify:${codeHash}`,
          emailState: "QUEUED",
        },
      },
      { upsert: true, returnDocument: "after" },
    );

    try {
      await sendVerificationCodeEmail({ email: user.email, name: user.name, code });
      await NotificationModel.updateOne({ _id: notification._id }, { $set: { emailState: "SENT" }, $inc: { emailAttemptCount: 1 } });
    } catch {
      await NotificationModel.updateOne({ _id: notification._id }, { $set: { emailState: "FAILED" }, $inc: { emailAttemptCount: 1 } });
    }

    return Response.json({ message: genericMessage }, { status: 202, headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (!(error instanceof EmailConfigurationError) && typeof error === "object" && error !== null && "code" in error && error.code === 11000) {
      return Response.json({ message: genericMessage }, { status: 202 });
    }
    return Response.json({ error: "Account registration is temporarily unavailable." }, { status: 503 });
  }
}
