import { after } from "next/server";
import { auth } from "@/auth";
import { apiErrorResponse } from "@/lib/api/errors";
import { consumeAuthAttempt } from "@/lib/auth/rate-limit";
import { isSameOriginRequest } from "@/lib/auth/same-origin";
import { connectToDatabase } from "@/lib/db/connect";
import { canStreamPublishedTrack } from "@/lib/catalog/visibility";
import { ArtistModel } from "@/models/artist";
import { AlbumModel } from "@/models/album";
import { TrackModel } from "@/models/track";
import { copyrightReportSchema } from "@/lib/validation/copyright";
import { createCopyrightReport } from "@/lib/copyright/service";
import { processCopyrightReportEmailOutbox } from "@/lib/email/copyright-outbox";

export async function POST(request: Request) {
  if (!isSameOriginRequest(request)) return Response.json({ error: "Request origin could not be verified." }, { status: 403, headers: { "Cache-Control": "no-store" } });
  try {
    const body = copyrightReportSchema.safeParse(await request.json().catch(() => null));
    if (!body.success) return Response.json({ error: "Provide your contact details, identify the work, and confirm you are authorized to report it." }, { status: 400, headers: { "Cache-Control": "no-store" } });

    await connectToDatabase();
    let trackId: string | undefined;
    if (body.data.trackId) {
      const track = await TrackModel.findOne({ _id: body.data.trackId, status: "PUBLISHED" }).select("primaryArtist album status").lean();
      if (!track) return Response.json({ error: "The selected recording is not available for reporting." }, { status: 404, headers: { "Cache-Control": "no-store" } });
      const [artist, album] = await Promise.all([
        ArtistModel.findById(track.primaryArtist).select("status").lean(),
        track.album ? AlbumModel.findOne({ _id: track.album, primaryArtist: track.primaryArtist }).select("status").lean() : Promise.resolve(null),
      ]);
      if (!canStreamPublishedTrack({ trackStatus: track.status, artistStatus: artist?.status ?? null, albumRequired: Boolean(track.album), albumStatus: album?.status ?? null })) {
        return Response.json({ error: "The selected recording is not available for reporting." }, { status: 404, headers: { "Cache-Control": "no-store" } });
      }
      trackId = track._id.toString();
    }

    const allowed = await consumeAuthAttempt({ purpose: "copyright-report", email: body.data.claimantEmail, request, limit: 5, windowSeconds: 60 * 60 });
    if (!allowed) return Response.json({ error: "Report limit reached. Please wait before submitting another." }, { status: 429, headers: { "Cache-Control": "no-store" } });

    const session = await auth();
    const report = await createCopyrightReport({
      ...(trackId ? { trackId } : {}),
      ...(session?.user?.id ? { reporterId: session.user.id } : {}),
      claimantName: body.data.claimantName,
      claimantEmail: body.data.claimantEmail,
      workDescription: body.data.workDescription,
      evidence: body.data.evidence,
    });
    after(async () => { await processCopyrightReportEmailOutbox().catch(() => undefined); });
    return Response.json(report, { status: 201, headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return apiErrorResponse(error, "Could not submit your report.");
  }
}
