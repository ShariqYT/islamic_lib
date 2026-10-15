import { apiErrorResponse } from "@/lib/api/errors";
import { requirePermission } from "@/lib/auth/require-permission";
import { isSameOriginRequest } from "@/lib/auth/same-origin";
import { connectToDatabase } from "@/lib/db/connect";
import { createPrivateEvidenceReadUrl } from "@/lib/storage/r2";
import { objectIdSchema } from "@/lib/validation/library";
import { CopyrightReportModel } from "@/models/copyright-report";

type RouteContext = { params: Promise<{ reportId: string }> };

export async function POST(request: Request, context: RouteContext) {
  if (!isSameOriginRequest(request)) return Response.json({ error: "Request origin could not be verified." }, { status: 403, headers: { "Cache-Control": "no-store" } });
  try {
    await requirePermission("copyright:review", request);
    const { reportId: rawId } = await context.params;
    const id = objectIdSchema.safeParse(rawId);
    if (!id.success) return Response.json({ error: "Invalid report identifier." }, { status: 400, headers: { "Cache-Control": "no-store" } });
    await connectToDatabase();
    const report = await CopyrightReportModel.findById(id.data).select("+evidenceObjectKey").lean();
    if (!report?.evidenceObjectKey) return Response.json({ error: "No evidence file is attached to this report." }, { status: 404, headers: { "Cache-Control": "no-store" } });
    const url = await createPrivateEvidenceReadUrl(report.evidenceObjectKey, 60);
    return Response.json({ url }, { headers: { "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" } });
  } catch (error) {
    return apiErrorResponse(error, "Could not open the evidence file.");
  }
}
