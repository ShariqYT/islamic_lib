import { createHash } from "node:crypto";
import mongoose from "mongoose";
import { apiErrorResponse } from "@/lib/api/errors";
import { consumeAuthAttempt } from "@/lib/auth/rate-limit";
import { isSameOriginRequest } from "@/lib/auth/same-origin";
import { connectToDatabase } from "@/lib/db/connect";
import { sendEmailAddressChangedEmail } from "@/lib/email/verification";
import { AuditLogModel } from "@/models/audit-log";
import { emailChangeCompletionSchema } from "@/lib/validation/auth";
import { UserModel } from "@/models/user";

export async function POST(request: Request) {
  if (!isSameOriginRequest(request)) return Response.json({ error: "Request origin could not be verified." }, { status: 403, headers: { "Cache-Control": "no-store" } });
  const body = emailChangeCompletionSchema.safeParse(await request.json().catch(() => null));
  if (!body.success) return Response.json({ error: "This verification link is invalid or expired." }, { status: 400, headers: { "Cache-Control": "no-store" } });

  const tokenHash = createHash("sha256").update(body.data.token).digest("hex");
  try {
    const allowed = await consumeAuthAttempt({ purpose: "email-change", email: tokenHash, request, limit: 10, windowSeconds: 15 * 60 });
    if (!allowed) return Response.json({ error: "Please wait before trying again." }, { status: 429, headers: { "Cache-Control": "no-store" } });
    await connectToDatabase();
    let oldEmail = "";
    let newEmail = "";
    let name = "";
    let completed = false;
    const session = await mongoose.startSession();
    try {
      await session.withTransaction(async () => {
        completed = false;
        oldEmail = "";
        newEmail = "";
        name = "";
        const now = new Date();
        const user = await UserModel.findOne({ emailChangeTokenHash: tokenHash, emailChangeExpiresAt: { $gt: now }, status: "ACTIVE" })
          .select("email name +pendingEmail +emailChangeTokenHash +emailChangeExpiresAt")
          .session(session);
        if (!user?.pendingEmail) return;

        const targetEmail = user.pendingEmail;
        const changed = await UserModel.updateOne(
          { _id: user._id, status: "ACTIVE", emailChangeTokenHash: tokenHash, emailChangeExpiresAt: { $gt: now }, pendingEmail: targetEmail },
          {
            $set: { email: targetEmail, emailVerifiedAt: now },
            $inc: { sessionVersion: 1 },
            $unset: { pendingEmail: 1, emailChangeTokenHash: 1, emailChangeExpiresAt: 1 },
          },
          { session },
        );
        if (!changed.modifiedCount) return;
        await AuditLogModel.create([{
          actor: user._id,
          action: "USER_EMAIL_CHANGED",
          subjectType: "User",
          subjectId: user._id,
          summary: "A verified account email address changed; previous sessions were revoked.",
        }], { session });
        oldEmail = user.email;
        newEmail = targetEmail;
        name = user.name;
        completed = true;
      });
    } finally {
      await session.endSession();
    }
    if (!completed) return Response.json({ error: "This verification link is invalid or expired." }, { status: 400, headers: { "Cache-Control": "no-store" } });

    try {
      await sendEmailAddressChangedEmail({ email: oldEmail, name, newEmail });
    } catch {
      // The verified email change and session revocation are committed even if the alert cannot be delivered.
    }
    return Response.json({ message: "Email address changed. All existing sessions were signed out; sign in with the new address." }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (typeof error === "object" && error !== null && "code" in error && error.code === 11000) {
      return Response.json({ error: "That email address is already in use." }, { status: 409, headers: { "Cache-Control": "no-store" } });
    }
    return apiErrorResponse(error, "Email verification is temporarily unavailable.");
  }
}
