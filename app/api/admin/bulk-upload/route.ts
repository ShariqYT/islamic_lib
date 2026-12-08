import { apiErrorResponse } from "@/lib/api/errors";
import { requirePermission } from "@/lib/auth/require-permission";
import { sameOriginFailureResponse } from "@/lib/auth/same-origin";
import { connectToDatabase } from "@/lib/db/connect";
import { escapeRegex } from "@/lib/validation/catalog";
import { submissionUploadSchema } from "@/lib/validation/submission";
import { startSubmission } from "@/lib/submissions/service";
import { ArtistModel } from "@/models/artist";
import { TrackModel } from "@/models/track";

export async function POST(request: Request) {
  try {
    const originFailure = sameOriginFailureResponse(request);
    if (originFailure) return originFailure;
    const user = await requirePermission("catalog:manage", request);
    const body = submissionUploadSchema.safeParse(await request.json().catch(() => null));
    if (!body.success) return Response.json({ error: "Check the required details, rights confirmation and file format or size.", fields: body.error.flatten().fieldErrors }, { status: 400 });
    await connectToDatabase();
    const artist = await ArtistModel.findOne({ name: new RegExp(`^${escapeRegex(body.data.artistName.trim())}$`, "i") }).select("_id").lean();
    if (artist && await TrackModel.exists({ primaryArtist: artist._id, title: new RegExp(`^${escapeRegex(body.data.title.trim())}$`, "i") })) {
      return Response.json({ error: "A track with this title and artist already exists. Check the catalog before publishing." }, { status: 409 });
    }
    const result = await startSubmission({ userId: user.id, request, data: body.data, adminDirect: true });
    return Response.json(result, { status: 201, headers: { "Cache-Control": "no-store" } });
  } catch (error) { return apiErrorResponse(error, "Could not start the upload."); }
}
