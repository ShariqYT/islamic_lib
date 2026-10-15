import { apiErrorResponse } from "@/lib/api/errors";
import { requirePermission } from "@/lib/auth/require-permission";
import { connectToDatabase } from "@/lib/db/connect";
import { SubmissionModel } from "@/models/submission";
import { z } from "zod";

const reviewQueueQuery = z.object({
  status: z.enum(["PENDING", "IN_REVIEW"]).default("PENDING"),
  page: z.coerce.number().int().min(1).max(10_000).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(25),
});

export async function GET(request: Request) {
  try {
    await requirePermission("submission:review", request);
    const query = reviewQueueQuery.safeParse(Object.fromEntries(new URL(request.url).searchParams.entries()));
    if (!query.success) return Response.json({ error: "Invalid review filters." }, { status: 400 });
    await connectToDatabase();
    const filter = { status: query.data.status };
    const [items, total] = await Promise.all([
      SubmissionModel.find(filter)
        .select("title artistName albumTitle language transliteration description credits status offlinePermissionDeclaration uploader reviewer +durationSeconds createdAt")
        .populate("uploader", "name email")
        .populate("reviewer", "name")
        .sort({ createdAt: 1, _id: 1 })
        .skip((query.data.page - 1) * query.data.limit)
        .limit(query.data.limit)
        .lean(),
      SubmissionModel.countDocuments(filter),
    ]);
    return Response.json({ items, page: query.data.page, limit: query.data.limit, total }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    return apiErrorResponse(error, "Could not load the review queue.");
  }
}
