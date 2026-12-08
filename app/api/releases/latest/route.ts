import { NextResponse } from "next/server";
import { getLatestReleaseCached } from "@/lib/releases";

export async function GET() {
  const release = await getLatestReleaseCached();
  return NextResponse.json(
    { ok: true, ...release, release },
    {
      headers: {
        "Access-Control-Allow-Origin": "*",
        "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400",
      },
    },
  );
}
