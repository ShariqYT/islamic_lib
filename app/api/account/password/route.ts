import { apiErrorResponse } from "@/lib/api/errors";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import { consumeAuthAttempt } from "@/lib/auth/rate-limit";
import { requirePermission } from "@/lib/auth/require-permission";
import { isSameOriginRequest } from "@/lib/auth/same-origin";
import { connectToDatabase } from "@/lib/db/connect";
import { sendPasswordChangedEmail } from "@/lib/email/verification";
import { accountPasswordChangeSchema } from "@/lib/validation/auth";
import { UserModel } from "@/models/user";

export async function POST(request: Request) {
  if (!isSameOriginRequest(request)) return Response.json({ error: "Request origin could not be verified." }, { status: 403, headers: { "Cache-Control": "no-store" } });
  try {
    const sessionUser = await requirePermission("account:manage-own", request);
    const body = accountPasswordChangeSchema.safeParse(await request.json().catch(() => null));
    if (!body.success) return Response.json({ error: "Enter your current password and a new password of at least 12 characters. The new password must be different." }, { status: 400 });

    await connectToDatabase();
    const user = await UserModel.findOne({ _id: sessionUser.id, status: "ACTIVE" }).select("+passwordHash email name");
    if (!user?.passwordHash) return Response.json({ error: "Your account is no longer active." }, { status: 401 });

    const allowed = await consumeAuthAttempt({ purpose: "account-security", email: user.email, request, limit: 5, windowSeconds: 15 * 60 });
    if (!allowed) return Response.json({ error: "Too many attempts. Please wait before trying again." }, { status: 429, headers: { "Cache-Control": "no-store" } });

    if (!await verifyPassword(body.data.currentPassword, user.passwordHash)) {
      return Response.json({ error: "The current password is incorrect." }, { status: 400, headers: { "Cache-Control": "no-store" } });
    }

    const passwordHash = await hashPassword(body.data.newPassword);
    const updated = await UserModel.findOneAndUpdate(
      { _id: user._id, status: "ACTIVE", passwordHash: user.passwordHash },
      { $set: { passwordHash }, $inc: { sessionVersion: 1 } },
      { returnDocument: "after", projection: { email: 1, name: 1 } },
    );
    if (!updated) return Response.json({ error: "Your account changed during this request. Sign in again and retry." }, { status: 409, headers: { "Cache-Control": "no-store" } });

    try {
      await sendPasswordChangedEmail({ email: updated.email, name: updated.name });
    } catch {
      // The password update and session revocation are committed regardless of SMTP availability.
    }
    return Response.json({ message: "Password updated. Sign in again with your new password." }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return apiErrorResponse(error, "Could not update your password.");
  }
}
