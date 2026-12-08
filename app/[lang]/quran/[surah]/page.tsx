import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { getSurah, getSurahIndex } from "@/lib/quran/data";
import { QuranReader } from "@/app/[lang]/quran/[surah]/quran-reader";
import { QuranAttribution } from "@/app/[lang]/quran/quran-attribution";
import { JsonLd } from "@/app/ui/json-ld";
import { pageMetadata } from "@/lib/seo/site";
import { isLocale } from "@/lib/i18n/locales";
import { breadcrumbNode, jsonLdGraph, quranChapterNode } from "@/lib/seo/json-ld";

type Props = { params: Promise<{ lang: string; surah: string }> };

function surahNumber(raw: string) {
  return /^\d{1,3}$/.test(raw) ? Number(raw) : Number.NaN;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang, surah: raw } = await params;
  const surah = await getSurah(surahNumber(raw));
  if (!surah) return { title: "Surah not found", robots: { index: false, follow: false } };
  return pageMetadata({
    path: `/quran/${surah.id}`,
    title: `Surah ${surah.transliteration} (${surah.translation})`,
    description: `Read Surah ${surah.transliteration} — ${surah.totalVerses} verses — in Arabic with transliteration and translation, and listen verse by verse.`,
    locale: isLocale(lang) ? lang : undefined,
    image: null,
  });
}

export default async function SurahPage({ params }: Props) {
  const { surah: raw } = await params;
  const id = surahNumber(raw);
  const [surah, index] = await Promise.all([getSurah(id), getSurahIndex()]);
  if (!surah) notFound();
  return (
    <main className="quran-reader-page page-width">
      <JsonLd
        data={jsonLdGraph([
          quranChapterNode({ id: surah.id, transliteration: surah.transliteration, translation: surah.translation, totalVerses: surah.totalVerses }),
          breadcrumbNode([
            { name: "Home", path: "/" },
            { name: "Qur'an", path: "/quran" },
            { name: `Surah ${surah.transliteration}`, path: `/quran/${surah.id}` },
          ]),
        ])}
      />
      <QuranReader surah={surah} previous={index[id - 2] ?? null} next={index[id] ?? null} />
      <QuranAttribution />
    </main>
  );
}
