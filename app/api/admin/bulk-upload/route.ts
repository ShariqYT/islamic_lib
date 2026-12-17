import { apiErrorResponse } from "@/lib/api/errors";
import { requirePermission } from "@/lib/auth/require-permission";
import { sameOriginFailureResponse } from "@/lib/auth/same-origin";
import { connectToDatabase } from "@/lib/db/connect";
import { escapeRegex } from "@/lib/validation/catalog";
import { submissionUploadSchema } from "@/lib/validation/submission";
import { startSubmission } from "@/lib/submissions/service";
import { ArtistModel } from "@/models/artist";
import { TrackModel } from "@/models/track";
import { SubmissionModel } from "@/models/submission";
import { objectIdSchema } from "@/lib/validation/library";

export async function POST(request: Request) {
  try {
    const originFailure = sameOriginFailureResponse(request);
    if (originFailure) return originFailure;
    const user = await requirePermission("catalog:manage", request);
    const raw = await request.json().catch(() => null);
    const requestedId = objectIdSchema.safeParse(raw?.submissionId);
    if (raw?.submissionId !== undefined && !requestedId.success) return Response.json({ error: "Invalid upload identifier." }, { status: 400 });
    const body = submissionUploadSchema.safeParse(raw);
    if (!body.success) return Response.json({ error: "Check the required details, rights confirmation and file format or size.", fields: body.error.flatten().fieldErrors }, { status: 400 });
    await connectToDatabase();
    if (requestedId.success) {
      const existing = await SubmissionModel.findOne({ _id: requestedId.data }).select("uploader status +adminDirect publishedTrack").lean();
      if (existing) {
        if (!existing.adminDirect || existing.uploader.toString() !== user.id) return Response.json({ error: "Upload identifier is unavailable." }, { status: 409 });
        return Response.json({ submissionId: requestedId.data, status: existing.status, trackId: existing.publishedTrack?.toString() }, { headers: { "Cache-Control": "no-store" } });
      }
    }
    const artist = await ArtistModel.findOne({ name: new RegExp(`^${escapeRegex(body.data.artistName.trim())}$`, "i") }).select("_id").lean();
    if (artist && await TrackModel.exists({ primaryArtist: artist._id, title: new RegExp(`^${escapeRegex(body.data.title.trim())}$`, "i") })) {
      return Response.json({ error: "A track with this title and artist already exists. Check the catalog before publishing." }, { status: 409 });
    }
    const result = await startSubmission({ userId: user.id, request, data: body.data, adminDirect: true, ...(requestedId.success ? { submissionId: requestedId.data } : {}) });
    return Response.json(result, { status: 201, headers: { "Cache-Control": "no-store" } });
  } catch (error) { return apiErrorResponse(error, "Could not start the upload."); }
}
