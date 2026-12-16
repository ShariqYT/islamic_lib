import { getSurahTranslation } from "@/lib/quran/data";
import { isTranslationCode, isValidSurah } from "@/lib/quran/meta";

/** Translation lines for one surah, used when a reader switches translation language. */
export async function GET(request: Request, { params }: { params: Promise<{ surah: string }> }) {
  const { surah: rawSurah } = await params;
  const surah = Number(rawSurah);
  const language = new URL(request.url).searchParams.get("lang");
  if (!/^\d{1,3}$/.test(rawSurah) || !isValidSurah(surah)) return Response.json({ error: "Choose a surah from 1 to 114." }, { status: 404 });
  if (!isTranslationCode(language)) return Response.json({ error: "Choose a supported translation." }, { status: 400 });
  try {
    const translation = await getSurahTranslation(surah, language);
    if (!translation) return Response.json({ error: "That surah could not be found." }, { status: 404 });
    // Keep text at the CDN for 30 days. Browser revalidation helps existing clients see updates after a new deployment.
    return Response.json(translation, { headers: { "Cache-Control": "public, max-age=0, must-revalidate, s-maxage=2592000" } });
  } catch {
    return Response.json({ error: "The translation could not be loaded." }, { status: 500 });
  }
}
