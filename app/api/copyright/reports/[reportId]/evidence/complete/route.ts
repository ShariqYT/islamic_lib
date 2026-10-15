import { z } from "zod";
import { apiErrorResponse } from "@/lib/api/errors";
import { consumeAuthAttempt } from "@/lib/auth/rate-limit";
import { isSameOriginRequest } from "@/lib/auth/same-origin";
import { completeCopyrightEvidenceUpload } from "@/lib/copyright/service";
import { objectIdSchema } from "@/lib/validation/library";

type RouteContext = { params: Promise<{ reportId: string }> };
const bodySchema = z.object({ token: z.string().min(32).max(64) }).strict();

export async function POST(request: Request, context: RouteContext) {
  if (!isSameOriginRequest(request)) return Response.json({ error: "Request origin could not be verified." }, { status: 403, headers: { "Cache-Control": "no-store" } });
  try {
    const { reportId: rawId } = await context.params;
    const id = objectIdSchema.safeParse(rawId);
    const body = bodySchema.safeParse(await request.json().catch(() => null));
    if (!id.success || !body.success) return Response.json({ error: "Evidence upload details are invalid." }, { status: 400, headers: { "Cache-Control": "no-store" } });
    const allowed = await consumeAuthAttempt({ purpose: "copyright-evidence", email: id.data, request, limit: 10, windowSeconds: 60 * 60 });
    if (!allowed) return Response.json({ error: "Evidence upload limit reached. Please wait before trying again." }, { status: 429, headers: { "Cache-Control": "no-store" } });
    const result = await completeCopyrightEvidenceUpload({ reportId: id.data, token: body.data.token });
    return Response.json(result, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return apiErrorResponse(error, "Could not attach the evidence file.");
  }
}
