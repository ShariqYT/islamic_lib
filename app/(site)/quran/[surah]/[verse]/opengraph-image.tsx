import { getSurah } from "@/lib/quran/data";
import { ogCard, ogSize } from "@/lib/og/card";

export const alt = "A verse of the Qur'an on IslamicLib";
export const size = ogSize;
export const contentType = "image/png";

// The long-lived CDN cache for the rendered PNG is set inside `ogCard`
// (`Cache-Control: s-maxage`), which is the supported route-segment-free way
// to keep social-crawler hits from re-rendering the card.

export default async function Image({ params }: { params: Promise<{ surah: string; verse: string }> }) {
  const { surah: rawSurah, verse: rawVerse } = await params;
  const surah = /^\d{1,3}$/.test(rawSurah) ? await getSurah(Number(rawSurah)) : null;
  const verse = surah && /^\d{1,3}$/.test(rawVerse) ? surah.verses[Number(rawVerse) - 1] : undefined;
  if (!surah || !verse) return ogCard({ kicker: "The Noble Qur'an", title: "Read and listen", accent: "gold" });
  return ogCard({
    kicker: "The Noble Qur'an",
    title: `${surah.transliteration} ${surah.id}:${verse.id}`,
    quote: verse.translation,
    footer: "Saheeh International",
    accent: "gold",
  });
}
