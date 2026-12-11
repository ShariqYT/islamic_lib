import { randomUUID } from "node:crypto";
import { apiErrorResponse } from "@/lib/api/errors";
import { requirePermission } from "@/lib/auth/require-permission";
import { sameOriginFailureResponse } from "@/lib/auth/same-origin";
import { consumeAuthAttempt } from "@/lib/auth/rate-limit";
import { connectToDatabase } from "@/lib/db/connect";
import { sendNotificationEmail } from "@/lib/email/verification";
import { safeEmailErrorCode } from "@/lib/email/outbox-policy";
import { UserModel } from "@/models/user";

// Temporary SMTP/template diagnostic. It does not inspect or change the notification outbox.
export async function POST(request: Request) {
  try {
    const failure = sameOriginFailureResponse(request);
    if (failure) return failure;
    const user = await requirePermission("users:manage", request);
    const allowed = await consumeAuthAttempt({ purpose: "bulk-email-test", email: user.id, request, limit: 5, windowSeconds: 3600 });
    if (!allowed) return Response.json({ error: "Test limit reached. Try again later." }, { status: 429 });
    await connectToDatabase();
    const recipient = await UserModel.findOne({ _id: user.id, status: "ACTIVE", emailVerifiedAt: { $type: "date" } }).select("email name").lean();
    if (!recipient) return Response.json({ error: "Your account must have an active, verified email address." }, { status: 400 });
    const batchItems = [
      { submissionId: "sample-1", title: "Sample recording one", artistName: "Sample artist" },
      { submissionId: "sample-2", title: "Sample recording two", artistName: "Sample artist" },
    ];
    const common = { email: recipient.email, name: recipient.name, actionPath: "/my-submissions", batchItems };
    const results = await Promise.allSettled([
      sendNotificationEmail({ ...common, notificationId: randomUUID(), title: "TEST: Bulk submissions received", body: "This is a sample submission summary; no recordings were submitted.", batchStatus: "Pending review at submission" }),
      sendNotificationEmail({ ...common, notificationId: randomUUID(), title: "TEST: Bulk submissions approved", body: "This is a sample approval summary; no recordings were approved.", batchStatus: "Approved and published" }),
    ]);
    const result = (index: number) => results[index].status === "fulfilled" ? { accepted: true } : { accepted: false, error: safeEmailErrorCode((results[index] as PromiseRejectedResult).reason) };
    return Response.json({ submission: result(0), approval: result(1) }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return apiErrorResponse(error, "Could not send test emails.");
  }
}
