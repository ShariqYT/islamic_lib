import { after } from "next/server";
import { z } from "zod";
import { requirePermission } from "@/lib/auth/require-permission";
import { sameOriginFailureResponse } from "@/lib/auth/same-origin";
import { apiErrorResponse } from "@/lib/api/errors";
import { connectToDatabase } from "@/lib/db/connect";
import { releaseBulkNotifications } from "@/lib/email/bulk-notifications";
import { processNotificationEmailOutbox } from "@/lib/email/outbox";
import { objectIdSchema } from "@/lib/validation/library";

const schema = z.object({ batchId: objectIdSchema, type: z.enum(["submission", "approval"]) });
export async function POST(request: Request) {
  try {
    const failure = sameOriginFailureResponse(request); if (failure) return failure;
    const data = schema.safeParse(await request.json().catch(() => null));
    if (!data.success) return Response.json({ error: "Invalid batch." }, { status: 400 });
    const user = await requirePermission(data.data.type === "submission" ? "creator:manage-own" : "submission:review", request);
    await connectToDatabase();
    await releaseBulkNotifications(user.id, data.data.batchId, data.data.type);
    after(async () => { await processNotificationEmailOutbox(25, { ownerId: user.id, batchId: data.data.batchId, type: data.data.type }).catch(() => undefined); });
    return Response.json({ queued: true }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) { return apiErrorResponse(error, "Could not queue the batch email."); }
}
