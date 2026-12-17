import { NextResponse } from "next/server";
import { getLatestReleaseCached, RELEASE_CACHE_TAG } from "@/lib/releases";

export async function GET() {
  const release = await getLatestReleaseCached();
  return NextResponse.json(
    { ok: true, ...release, release },
    {
      headers: {
        "Access-Control-Allow-Origin": "*",
        "Cache-Control": release.unavailable ? "no-store" : "public, max-age=0, must-revalidate, s-maxage=86400",
        ...(release.unavailable ? {} : { "Vercel-Cache-Tag": RELEASE_CACHE_TAG }),
      },
    },
  );
}
