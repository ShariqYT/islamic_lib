import { apiErrorResponse } from "@/lib/api/errors";
import { requirePermission } from "@/lib/auth/require-permission";
import { isSameOriginRequest } from "@/lib/auth/same-origin";
import { connectToDatabase } from "@/lib/db/connect";
import { UserModel } from "@/models/user";

export async function POST(request: Request) {
  if (!isSameOriginRequest(request)) return Response.json({ error: "Request origin could not be verified." }, { status: 403, headers: { "Cache-Control": "no-store" } });
  try {
    const sessionUser = await requirePermission("account:manage-own", request);
    await connectToDatabase();
    const result = await UserModel.updateOne(
      { _id: sessionUser.id, status: "ACTIVE" },
      { $inc: { sessionVersion: 1 } },
    );
    if (!result.matchedCount) return Response.json({ error: "Your account is no longer active." }, { status: 401 });
    return Response.json({ revoked: true }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return apiErrorResponse(error, "Could not revoke your sessions.");
  }
}
