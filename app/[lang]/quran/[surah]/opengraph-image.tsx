import { getSurah } from "@/lib/quran/data";
import { ogCard, ogSize } from "@/lib/og/card";

export const alt = "A surah of the Qur'an on IslamicLib";
export const size = ogSize;
export const contentType = "image/png";

// The long-lived CDN cache for the rendered PNG is set inside `ogCard`
// (`Cache-Control: s-maxage`), which is the supported route-segment-free way
// to keep social-crawler hits from re-rendering the card.

export default async function Image({ params }: { params: Promise<{ surah: string }> }) {
  const { surah: raw } = await params;
  const surah = /^\d{1,3}$/.test(raw) ? await getSurah(Number(raw)) : null;
  if (!surah) return ogCard({ kicker: "The Noble Qur'an", title: "Read and listen", accent: "gold" });
  return ogCard({
    kicker: `The Noble Qur'an · Surah ${surah.id}`,
    title: surah.transliteration,
    subtitle: `${surah.translation} · ${surah.type === "meccan" ? "Meccan" : "Medinan"} · ${surah.totalVerses} verses`,
    quote: surah.verses[0]?.translation ?? null,
    footer: "Read · Listen · Reflect",
    accent: "gold",
  });
}
