import { apiErrorResponse } from "@/lib/api/errors";
import { requirePermission } from "@/lib/auth/require-permission";
import { applyAdminMediaUpload, createAdminMediaUpload, removeAdminArtwork } from "@/lib/admin/media";
import { adminMediaRequestSchema } from "@/lib/validation/admin-media";
import { sameOriginFailureResponse } from "@/lib/auth/same-origin";

const noStore = { "Cache-Control": "private, no-store" };

/**
 * Cover art and audio replacement for submissions (reviewers) and catalog tracks (catalog managers).
 * Files go to a private staging key first and are verified before they replace the current file.
 */
export async function POST(request: Request) {
  try {
    const originFailure = sameOriginFailureResponse(request);
    if (originFailure) return originFailure;
    const body = adminMediaRequestSchema.safeParse(await request.json().catch(() => null));
    if (!body.success) return Response.json({ error: "Check the file details and try again.", fields: body.error.flatten().fieldErrors }, { status: 400, headers: noStore });
    const actor = await requirePermission(body.data.subject === "tracks" ? "catalog:manage" : "submission:review", request);
    if (body.data.action === "upload-url") {
      const result = await createAdminMediaUpload({ ...body.data, actorId: actor.id });
      return Response.json(result, { status: 201, headers: noStore });
    }
    if (body.data.action === "complete") {
      const result = await applyAdminMediaUpload({ ...body.data, actorId: actor.id });
      return Response.json(result, { headers: noStore });
    }
    const result = await removeAdminArtwork({ subject: body.data.subject, id: body.data.id, actorId: actor.id });
    return Response.json(result, { headers: noStore });
  } catch (error) {
    return apiErrorResponse(error, "Could not update this file.");
  }
}
