import { z } from "zod";
import { apiErrorResponse } from "@/lib/api/errors";
import { requirePermission } from "@/lib/auth/require-permission";
import { generateLyricsDraft } from "@/lib/lyrics/transcription";
import { catalogLanguages } from "@/lib/validation/catalog";
import { sameOriginFailureResponse } from "@/lib/auth/same-origin";

const generateLyricsSchema = z.object({
  subject: z.enum(["submissions", "tracks"]),
  id: z.string().regex(/^[a-f\d]{24}$/i),
  language: z.enum(catalogLanguages).optional(),
}).strict();

/** Transcribes a recording into a timed lyrics draft for the editor. Nothing is published until it is saved. */
export async function POST(request: Request) {
  try {
    const originFailure = sameOriginFailureResponse(request);
    if (originFailure) return originFailure;
    const body = generateLyricsSchema.safeParse(await request.json().catch(() => null));
    if (!body.success) return Response.json({ error: "Choose a recording to transcribe." }, { status: 400, headers: { "Cache-Control": "no-store" } });
    const actor = await requirePermission(body.data.subject === "tracks" ? "catalog:manage" : "submission:review", request);
    const result = await generateLyricsDraft({ ...body.data, actorId: actor.id });
    return Response.json(result, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return apiErrorResponse(error, "Lyrics could not be generated.");
  }
}
