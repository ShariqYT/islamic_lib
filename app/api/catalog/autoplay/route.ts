import { listAutoplayTracks } from "@/lib/catalog/service";

const objectId = /^[a-f\d]{24}$/i;

/** Recordings to continue with when a listener's queue runs out (see `listAutoplayTracks`). */
export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const after = params.get("after") ?? "";
  if (!objectId.test(after)) return Response.json({ error: "Choose the recording to continue from." }, { status: 400 });
  const excludeIds = (params.get("exclude") ?? "").split(",").map((id) => id.trim()).filter((id) => objectId.test(id)).slice(0, 500);
  const limit = Math.max(1, Math.min(10, Number(params.get("limit")) || 5));
  try {
    const items = await listAutoplayTracks({ afterTrackId: after, excludeIds, limit });
    return Response.json({ items }, { headers: { "Cache-Control": "private, no-store" } });
  } catch {
    return Response.json({ error: "The catalog is temporarily unavailable." }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}
