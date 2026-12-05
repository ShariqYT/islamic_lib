import { z } from "zod";
import { revokeNativeSession } from "@/lib/native-auth/service";

const schema = z.object({
  refresh_token: z.string().min(32).max(128).optional(),
});

export async function POST(request: Request) {
  const bearer = /^Bearer ([A-Za-z0-9_-]{32,})$/.exec(
    request.headers.get("authorization") ?? "",
  )?.[1];
  const body = schema.safeParse(await request.json().catch(() => ({})));
  if (!body.success)
    return Response.json(
      { error: "Invalid revoke request." },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  if (!body.data.refresh_token && !bearer)
    return Response.json(
      { error: "A native token is required." },
      { status: 401, headers: { "Cache-Control": "no-store" } },
    );
  await revokeNativeSession(body.data.refresh_token, bearer);
  return new Response(null, {
    status: 204,
    headers: { "Cache-Control": "no-store" },
  });
}
