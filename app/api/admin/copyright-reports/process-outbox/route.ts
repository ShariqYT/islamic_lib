import { z } from "zod";
import { apiErrorResponse } from "@/lib/api/errors";
import { isSameOriginRequest } from "@/lib/auth/same-origin";
import { requirePermission } from "@/lib/auth/require-permission";
import { processCopyrightReportEmailOutbox } from "@/lib/email/copyright-outbox";

const bodySchema = z.object({ retryFailed: z.boolean().optional() }).strict();

export async function POST(request: Request) {
  if (!isSameOriginRequest(request)) return Response.json({ error: "Request origin could not be verified." }, { status: 403, headers: { "Cache-Control": "no-store" } });
  try {
    await requirePermission("copyright:review", request);
    const body = bodySchema.safeParse(await request.json().catch(() => ({})));
    if (!body.success) return Response.json({ error: "Invalid email processing request." }, { status: 400, headers: { "Cache-Control": "no-store" } });
    const result = await processCopyrightReportEmailOutbox(25, body.data.retryFailed ?? false);
    return Response.json(result, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return apiErrorResponse(error, "Could not process claimant emails.");
  }
}
