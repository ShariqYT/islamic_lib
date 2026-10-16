import { hisnResponseSchema } from "@/lib/worship/hisn";
import index from "@/lib/worship/hisn-index.json";
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^\d{1,3}$/.test(id) || !index.some((chapter) => chapter.id === Number(id))) return Response.json({ error: "Unknown chapter." }, { status: 404 });
  try {
    // Fixed public provider, no user-supplied URL, no permanent local mirror.
    const response = await fetch(`https://www.hisnmuslim.com/api/en/${Number(id)}.json`, { signal: AbortSignal.timeout(10000), cache: "no-store" });
    if (!response.ok) throw new Error("Source unavailable");
    const text = await response.text();
    if (text.length > 1_000_000) throw new Error("Source too large");
    const result = hisnResponseSchema.parse(JSON.parse(text.replace(/^\uFEFF/, "")));
    return Response.json({ entries: Object.values(result).flat() }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return Response.json({ error: "The external Hisn al-Muslim collection is temporarily unavailable. Retry or open the original source." }, { status: 502, headers: { "Cache-Control": "no-store" } });
  }
}
