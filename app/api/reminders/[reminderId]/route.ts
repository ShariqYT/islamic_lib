import { apiErrorResponse } from "@/lib/api/errors";
import { requirePermission } from "@/lib/auth/require-permission";
import { deleteReminder, updateReminder } from "@/lib/reminders/service";
import { reminderUpdateSchema } from "@/lib/validation/reminders";
import { objectIdSchema } from "@/lib/validation/library";
import { sameOriginFailureResponse } from "@/lib/auth/same-origin";

type Context = { params: Promise<{ reminderId: string }> };
const privateHeaders = { "Cache-Control": "private, no-store" };

export async function PATCH(request: Request, { params }: Context) {
  try {
    const originFailure = sameOriginFailureResponse(request);
    if (originFailure) return originFailure;
    const user = await requirePermission("account:manage-own", request);
    const id = objectIdSchema.safeParse((await params).reminderId);
    if (!id.success) return Response.json({ error: "That reminder could not be found." }, { status: 404 });
    const body = reminderUpdateSchema.safeParse(await request.json().catch(() => null));
    if (!body.success) return Response.json({ error: body.error.issues[0]?.message ?? "Check the reminder details.", fields: body.error.flatten().fieldErrors }, { status: 400 });
    const item = await updateReminder(user.id, id.data, body.data);
    if (!item) return Response.json({ error: "That reminder could not be found." }, { status: 404 });
    return Response.json({ item }, { headers: privateHeaders });
  } catch (error) {
    return apiErrorResponse(error, "Could not update the reminder.");
  }
}

export async function DELETE(request: Request, { params }: Context) {
  try {
    const originFailure = sameOriginFailureResponse(request);
    if (originFailure) return originFailure;
    const user = await requirePermission("account:manage-own", request);
    const id = objectIdSchema.safeParse((await params).reminderId);
    if (!id.success) return Response.json({ error: "That reminder could not be found." }, { status: 404 });
    if (!await deleteReminder(user.id, id.data)) return Response.json({ error: "That reminder could not be found." }, { status: 404 });
    return Response.json({ deleted: true }, { headers: privateHeaders });
  } catch (error) {
    return apiErrorResponse(error, "Could not delete the reminder.");
  }
}
