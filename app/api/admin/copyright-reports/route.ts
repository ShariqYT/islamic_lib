import { connection } from "next/server";
import { z } from "zod";
import { apiErrorResponse } from "@/lib/api/errors";
import { requirePermission } from "@/lib/auth/require-permission";
import { connectToDatabase } from "@/lib/db/connect";
import { CopyrightReportModel } from "@/models/copyright-report";

const querySchema = z.object({
  status: z.enum(["OPEN", "IN_REVIEW", "TAKEDOWN", "REJECTED", "RESOLVED", "ALL"]).default("OPEN"),
  page: z.coerce.number().int().min(1).max(10_000).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(25),
});

export async function GET(request: Request) {
  // Read request-scoped authentication only at request time, not during prerender.
  await connection();
  try {
    await requirePermission("copyright:review", request);
    const query = querySchema.safeParse(Object.fromEntries(new URL(request.url).searchParams.entries()));
    if (!query.success) return Response.json({ error: "Invalid copyright report filters." }, { status: 400, headers: { "Cache-Control": "no-store" } });
    await connectToDatabase();
    const filter = query.data.status === "ALL" ? {} : { status: query.data.status };
    const [items, total] = await Promise.all([
      CopyrightReportModel.find(filter)
        .select("+claimantName +claimantEmail +workDescription claimOfAuthority track status reviewer +resolutionNote +evidenceObjectKey +pendingEvidenceObjectKey +evidenceUploadExpiresAt createdAt")
        .populate("track", "title slug status")
        .populate("reviewer", "name")
        .sort({ createdAt: 1, _id: 1 })
        .skip((query.data.page - 1) * query.data.limit)
        .limit(query.data.limit)
        .lean(),
      CopyrightReportModel.countDocuments(filter),
    ]);
    const safeItems = items.map(({ evidenceObjectKey, pendingEvidenceObjectKey, evidenceUploadExpiresAt, ...item }) => ({
      ...item,
      hasEvidence: Boolean(evidenceObjectKey),
      evidencePending: Boolean(pendingEvidenceObjectKey && evidenceUploadExpiresAt && evidenceUploadExpiresAt > new Date()),
    }));
    return Response.json({ items: safeItems, page: query.data.page, limit: query.data.limit, total }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    return apiErrorResponse(error, "Could not load copyright reports.");
  }
}
