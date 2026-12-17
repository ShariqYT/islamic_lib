import { apiErrorResponse } from "@/lib/api/errors";
import { requirePermission } from "@/lib/auth/require-permission";
import { createReminder, listReminders, ReminderLimitError } from "@/lib/reminders/service";
import { reminderInputSchema } from "@/lib/validation/reminders";
import { sameOriginFailureResponse } from "@/lib/auth/same-origin";

const privateHeaders = { "Cache-Control": "private, no-store" };

export async function GET(request: Request) {
  try {
    const user = await requirePermission("account:manage-own", request);
    return Response.json({ items: await listReminders(user.id) }, { headers: privateHeaders });
  } catch (error) {
    return apiErrorResponse(error, "Could not load your reminders.");
  }
}

export async function POST(request: Request) {
  try {
    const originFailure = sameOriginFailureResponse(request);
    if (originFailure) return originFailure;
    const user = await requirePermission("account:manage-own", request);
    const body = reminderInputSchema.safeParse(await request.json().catch(() => null));
    if (!body.success) return Response.json({ error: body.error.issues[0]?.message ?? "Check the reminder details.", fields: body.error.flatten().fieldErrors }, { status: 400 });
    return Response.json({ item: await createReminder(user.id, body.data) }, { status: 201, headers: privateHeaders });
  } catch (error) {
    if (error instanceof ReminderLimitError) return Response.json({ error: error.message }, { status: 409 });
    return apiErrorResponse(error, "Could not save the reminder.");
  }
}
