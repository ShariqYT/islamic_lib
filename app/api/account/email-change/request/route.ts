import { createHash, randomBytes } from "node:crypto";
import { apiErrorResponse } from "@/lib/api/errors";
import { verifyPassword } from "@/lib/auth/password";
import { consumeAuthAttempt } from "@/lib/auth/rate-limit";
import { requirePermission } from "@/lib/auth/require-permission";
import { isSameOriginRequest } from "@/lib/auth/same-origin";
import { EmailConfigurationError, getSmtpConfiguration, sendEmailChangeRequestedEmail, sendEmailChangeVerificationEmail } from "@/lib/email/verification";
import { connectToDatabase } from "@/lib/db/connect";
import { emailChangeRequestSchema } from "@/lib/validation/auth";
import { UserModel } from "@/models/user";

export async function POST(request: Request) {
  if (!isSameOriginRequest(request)) return Response.json({ error: "Request origin could not be verified." }, { status: 403, headers: { "Cache-Control": "no-store" } });
  try {
    const actor = await requirePermission("account:manage-own", request);
    const body = emailChangeRequestSchema.safeParse(await request.json().catch(() => null));
    if (!body.success) return Response.json({ error: "Enter a valid new email and your current password." }, { status: 400, headers: { "Cache-Control": "no-store" } });

    const allowed = await consumeAuthAttempt({ purpose: "email-change", email: actor.id, request, limit: 5, windowSeconds: 60 * 60 });
    if (!allowed) return Response.json({ error: "Too many email change requests. Please wait before trying again." }, { status: 429, headers: { "Cache-Control": "no-store" } });

    getSmtpConfiguration();
    await connectToDatabase();
    const user = await UserModel.findOne({ _id: actor.id, status: "ACTIVE" }).select("email name +passwordHash");
    if (!user?.passwordHash) return Response.json({ error: "Your account is no longer active." }, { status: 401, headers: { "Cache-Control": "no-store" } });
    if (!await verifyPassword(body.data.currentPassword, user.passwordHash)) return Response.json({ error: "The current password is incorrect." }, { status: 400, headers: { "Cache-Control": "no-store" } });
    if (body.data.email === user.email) return Response.json({ error: "Enter an email address different from your current one." }, { status: 400, headers: { "Cache-Control": "no-store" } });
    if (await UserModel.exists({ email: body.data.email })) return Response.json({ error: "That email address is already in use." }, { status: 409, headers: { "Cache-Control": "no-store" } });

    const token = randomBytes(32).toString("base64url");
    const tokenHash = createHash("sha256").update(token).digest("hex");
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
    const changed = await UserModel.updateOne(
      { _id: user._id, status: "ACTIVE", email: user.email },
      { $set: { pendingEmail: body.data.email, emailChangeTokenHash: tokenHash, emailChangeExpiresAt: expiresAt } },
    );
    if (!changed.modifiedCount) return Response.json({ error: "Your account changed during this request. Reload and retry." }, { status: 409, headers: { "Cache-Control": "no-store" } });

    try {
      await sendEmailChangeVerificationEmail({ email: body.data.email, name: user.name, token });
    } catch {
      return Response.json({ error: "Could not send the verification email. Your current address is unchanged; you can try again later." }, { status: 503, headers: { "Cache-Control": "no-store" } });
    }
    await sendEmailChangeRequestedEmail({ email: user.email, name: user.name, newEmail: body.data.email }).catch(() => undefined);
    return Response.json({ message: "A verification link was sent. Your current email stays active until you confirm the new address." }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof EmailConfigurationError) return Response.json({ error: "Email delivery is not configured." }, { status: 503, headers: { "Cache-Control": "no-store" } });
    return apiErrorResponse(error, "Could not request an email change.");
  }
}
