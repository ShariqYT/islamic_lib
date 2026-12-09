import { createHash } from "node:crypto";
import { sameOriginFailureResponse } from "@/lib/auth/same-origin";
import { consumeAuthAttempt } from "@/lib/auth/rate-limit";
import { connectToDatabase } from "@/lib/db/connect";
import { WebsiteVisitorModel } from "@/models/website-visitor";

async function handle(request: Request, remove: boolean) {
  const origin = sameOriginFailureResponse(request);
  if (origin) return origin;
  // Do not record a visit when a browser sends a privacy preference.
  if (!remove && (request.headers.get("sec-gpc") === "1" || request.headers.get("dnt") === "1")) return new Response(null, { status: 204 });
  const body = await request.json().catch(() => null);
  if (typeof body?.token !== "string" || !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(body.token)) return Response.json({ error: "Invalid visitor token." }, { status: 400 });
  try {
    const allowed = await consumeAuthAttempt({ purpose: "visitor-stats", email: "", request, limit: 100, windowSeconds: 3600 });
    if (!allowed) return Response.json({ error: "Try again later." }, { status: 429 });
    await connectToDatabase();
    await WebsiteVisitorModel.init();
    const tokenHash = createHash("sha256").update(body.token).digest("hex");
    if (remove) await WebsiteVisitorModel.deleteOne({ tokenHash });
    else await WebsiteVisitorModel.updateOne({ tokenHash }, { $setOnInsert: { tokenHash, createdAt: new Date() } }, { upsert: true });
    return new Response(null, { status: 204, headers: { "Cache-Control": "no-store" } });
  } catch { return Response.json({ error: "Visitor statistics unavailable." }, { status: 503, headers: { "Cache-Control": "no-store" } }); }
}
export function POST(request: Request) { return handle(request, false); }
export function DELETE(request: Request) { return handle(request, true); }
