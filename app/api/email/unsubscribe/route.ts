import { Types } from "mongoose";
import { setWeeklyDigest } from "@/lib/email/digest";
import { verifyDigestUnsubscribeToken } from "@/lib/email/digest-token";

async function unsubscribe(request: Request) {
  const url = new URL(request.url);
  const userId = url.searchParams.get("u") ?? "";
  const token = url.searchParams.get("t") ?? "";
  if (!Types.ObjectId.isValid(userId) || !token || !verifyDigestUnsubscribeToken(userId, token)) return false;
  await setWeeklyDigest(userId, false);
  return true;
}

/** Link in the digest email: switches the digest off and shows a confirmation page. */
export async function GET(request: Request) {
  const ok = await unsubscribe(request).catch(() => false);
  return Response.redirect(new URL(`/email/unsubscribed${ok ? "" : "?error=1"}`, request.url), 303);
}

/** RFC 8058 one-click unsubscribe from mail apps (List-Unsubscribe-Post). */
export async function POST(request: Request) {
  const ok = await unsubscribe(request).catch(() => false);
  return Response.json({ ok }, { status: ok ? 200 : 400, headers: { "Cache-Control": "no-store" } });
}
