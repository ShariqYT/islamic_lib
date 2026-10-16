import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { getSurah, getSurahIndex } from "@/lib/quran/data";
import { surahCount } from "@/lib/quran/meta";
import { QuranReader } from "@/app/[lang]/quran/[surah]/quran-reader";
import { QuranAttribution } from "@/app/[lang]/quran/quran-attribution";

type Props = { params: Promise<{ surah: string }> };

export function generateStaticParams() {
  return Array.from({ length: surahCount }, (_, index) => ({ surah: String(index + 1) }));
}

function surahNumber(raw: string) {
  return /^\d{1,3}$/.test(raw) ? Number(raw) : Number.NaN;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { surah: raw } = await params;
  const surah = await getSurah(surahNumber(raw));
  if (!surah) return { title: "Surah not found", robots: { index: false, follow: false } };
  return {
    title: `Surah ${surah.transliteration} (${surah.translation})`,
    description: `Read Surah ${surah.transliteration} — ${surah.totalVerses} verses — in Arabic with transliteration and translation, and listen verse by verse.`,
    alternates: { canonical: `/quran/${surah.id}` },
  };
}

export default async function SurahPage({ params }: Props) {
  const { surah: raw } = await params;
  const id = surahNumber(raw);
  const [surah, index] = await Promise.all([getSurah(id), getSurahIndex()]);
  if (!surah) notFound();
  return (
    <main className="quran-reader-page page-width">
      <QuranReader surah={surah} previous={index[id - 2] ?? null} next={index[id] ?? null} />
      <QuranAttribution />
    </main>
  );
}
