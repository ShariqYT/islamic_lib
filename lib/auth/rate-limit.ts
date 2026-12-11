import "server-only";
import { createHash } from "node:crypto";
import { connectToDatabase } from "@/lib/db/connect";
import { AuthRateLimitModel } from "@/models/auth-rate-limit";

export async function consumeAuthAttempt(input: {
  purpose: "visitor-stats" | "translation" | "login" | "register" | "verification" | "verification-code" | "verification-resend" | "password-reset" | "account-security" | "email-change" | "account-deletion" | "catalog-deletion" | "submission" | "admin-bulk-upload" | "creator-bulk-upload" | "submission-cancel" | "copyright-report" | "copyright-evidence" | "user-management" | "player-sync" | "feedback" | "profile-avatar" | "bulk-email-test";
  email: string;
  request: Request;
  limit: number;
  windowSeconds: number;
}): Promise<boolean> {
  await connectToDatabase();

  const trustedAddress = input.request.headers.get("x-vercel-forwarded-for") ?? "unknown";
  const key = createHash("sha256")
    .update(`${input.purpose}:${input.email.toLowerCase()}:${trustedAddress}`)
    .digest("hex");
  const now = new Date();
  const expiresAt = new Date(now.getTime() + input.windowSeconds * 1000);

  const counter = await AuthRateLimitModel.findOneAndUpdate(
    { key },
    [
      {
        $set: {
          key,
          count: {
            $cond: [
              { $gt: ["$expiresAt", now] },
              { $add: [{ $ifNull: ["$count", 0] }, 1] },
              1,
            ],
          },
          expiresAt: {
            $cond: [
              { $gt: ["$expiresAt", now] },
              "$expiresAt",
              expiresAt,
            ],
          },
        },
      },
    ],
    {
      upsert: true,
      returnDocument: "after",
      updatePipeline: true,
    },
  );

  return (counter?.count ?? 1) <= input.limit;
}
