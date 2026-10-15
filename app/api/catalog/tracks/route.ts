import { searchPublishedTracks } from "@/lib/catalog/service";
import { catalogSearchSchema } from "@/lib/validation/catalog";

export async function GET(request: Request) {
  const searchParams = Object.fromEntries(new URL(request.url).searchParams.entries());
  const parsed = catalogSearchSchema.safeParse(searchParams);

  if (!parsed.success) {
    return Response.json(
      { error: "Invalid catalog filters.", fields: parsed.error.flatten().fieldErrors },
      { status: 400 },
    );
  }

  try {
    const result = await searchPublishedTracks(parsed.data);
    return Response.json(
      result,
      { headers: { "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300" } },
    );
  } catch {
    return Response.json(
      { error: "The catalog is temporarily unavailable." },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
}
