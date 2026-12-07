import { NextResponse } from "next/server";
import { getLatestRelease } from "@/lib/releases";

export async function GET() {
  const release = await getLatestRelease();
  return NextResponse.json(
    { ok: true, ...release, release },
    {
      headers: {
        "Access-Control-Allow-Origin": "*",
        "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300",
      },
    },
  );
}
