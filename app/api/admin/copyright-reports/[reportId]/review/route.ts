import { after } from "next/server";
import { apiErrorResponse } from "@/lib/api/errors";
import { requirePermission } from "@/lib/auth/require-permission";
import { isSameOriginRequest } from "@/lib/auth/same-origin";
import { reviewCopyrightReport } from "@/lib/copyright/service";
import { objectIdSchema } from "@/lib/validation/library";
import { copyrightReviewSchema } from "@/lib/validation/copyright";
import { processCopyrightReportEmailOutbox } from "@/lib/email/copyright-outbox";

type RouteContext = { params: Promise<{ reportId: string }> };

export async function POST(request: Request, context: RouteContext) {
  if (!isSameOriginRequest(request)) return Response.json({ error: "Request origin could not be verified." }, { status: 403, headers: { "Cache-Control": "no-store" } });
  try {
    const reviewer = await requirePermission("copyright:review", request);
    const { reportId: rawId } = await context.params;
    const id = objectIdSchema.safeParse(rawId);
    if (!id.success) return Response.json({ error: "Invalid report identifier." }, { status: 400, headers: { "Cache-Control": "no-store" } });
    const body = copyrightReviewSchema.safeParse(await request.json().catch(() => null));
    if (!body.success) return Response.json({ error: "Check the review decision and resolution note." }, { status: 400, headers: { "Cache-Control": "no-store" } });
    const result = await reviewCopyrightReport({ reportId: id.data, reviewerId: reviewer.id, decision: body.data });
    if (body.data.action !== "start") after(async () => { await processCopyrightReportEmailOutbox().catch(() => undefined); });
    return Response.json(result, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return apiErrorResponse(error, "Could not save this copyright decision.");
  }
}
