import { apiErrorResponse } from "@/lib/api/errors";
import { requirePermission } from "@/lib/auth/require-permission";
import { isSameOriginRequest } from "@/lib/auth/same-origin";
import { connectToDatabase } from "@/lib/db/connect";
import { accountProfileSchema } from "@/lib/validation/auth";
import { UserModel } from "@/models/user";

export async function PATCH(request: Request) {
  if (!isSameOriginRequest(request)) return Response.json({ error: "Request origin could not be verified." }, { status: 403, headers: { "Cache-Control": "no-store" } });
  try {
    const sessionUser = await requirePermission("account:manage-own", request);
    const body = accountProfileSchema.safeParse(await request.json().catch(() => null));
    if (!body.success) return Response.json({ error: "Enter a name between 2 and 100 characters." }, { status: 400 });

    await connectToDatabase();
    const user = await UserModel.findOneAndUpdate(
      { _id: sessionUser.id, status: "ACTIVE" },
      { $set: { name: body.data.name } },
      { returnDocument: "after", projection: { name: 1 } },
    ).lean();
    if (!user) return Response.json({ error: "Your account is no longer active." }, { status: 401 });
    return Response.json({ name: user.name }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    return apiErrorResponse(error, "Could not update your profile.");
  }
}
