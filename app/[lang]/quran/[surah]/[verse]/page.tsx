import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import type { Metadata } from "next";
import { ArrowLeft, ChevronLeft, ChevronRight } from "lucide-react";
import { getSurah } from "@/lib/quran/data";
import { QuranAttribution } from "@/app/[lang]/quran/quran-attribution";
import { VerseActions } from "@/app/[lang]/quran/[surah]/[verse]/verse-actions";
import { JsonLd } from "@/app/ui/json-ld";
import { absoluteUrl, pageMetadata } from "@/lib/seo/site";
import { breadcrumbNode, jsonLdGraph } from "@/lib/seo/json-ld";

type Props = { params: Promise<{ surah: string; verse: string }> };
const arabicDigits = (value: number) => String(value).replace(/\d/g, (digit) => "٠١٢٣٤٥٦٧٨٩"[Number(digit)]);

async function load(params: Props["params"]) {
  const { surah: rawSurah, verse: rawVerse } = await params;
  if (!/^\d{1,3}$/.test(rawSurah) || !/^\d{1,3}$/.test(rawVerse)) return null;
  const surah = await getSurah(Number(rawSurah));
  const verse = surah?.verses[Number(rawVerse) - 1];
  return surah && verse ? { surah, verse } : null;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const found = await load(params);
  if (!found) return { title: "Verse not found", robots: { index: false, follow: false } };
  const { surah, verse } = found;
  return pageMetadata({
    path: `/quran/${surah.id}/${verse.id}`,
    title: `${surah.transliteration} ${surah.id}:${verse.id}`,
    description: verse.translation.slice(0, 180),
    image: null,
  });
}

async function VerseContent({ params }: Props) {
  const found = await load(params);
  if (!found) notFound();
  const { surah, verse } = found;
  return (
    <>
      <JsonLd
        data={jsonLdGraph([
          {
            "@type": "Quotation",
            "@id": `${absoluteUrl(`/quran/${surah.id}/${verse.id}`)}#verse`,
            name: `${surah.transliteration} ${surah.id}:${verse.id}`,
            text: verse.translation,
            inLanguage: "en",
            isBasedOn: {
              "@type": "Book",
              name: "The Noble Qur'an",
              url: absoluteUrl(`/quran/${surah.id}`),
              inLanguage: "ar",
            },
          },
          breadcrumbNode([
            { name: "Home", path: "/" },
            { name: "Qur'an", path: "/quran" },
            { name: `Surah ${surah.transliteration}`, path: `/quran/${surah.id}` },
            { name: `Verse ${verse.id}`, path: `/quran/${surah.id}/${verse.id}` },
          ]),
        ])}
      />
      <nav className="surah-crumbs verse-crumbs" aria-label="Breadcrumb">
        <Link href="/quran"><ArrowLeft size={14} aria-hidden="true" /> All surahs</Link>
        <span aria-hidden="true">/</span>
        <Link href={`/quran/${surah.id}`}>{surah.transliteration}</Link>
        <span aria-hidden="true">/</span>
        <span>Verse {verse.id}</span>
      </nav>
      <article className="verse-card" aria-labelledby="verse-title">
        <p className="quran-kicker" id="verse-title">The Noble Qur&apos;an · {surah.transliteration} {surah.id}:{verse.id}</p>
        <p className="verse-card-arabic quran-text" lang="ar" dir="rtl">{verse.text} <span className="quran-ayah-end" aria-hidden="true">{arabicDigits(verse.id)}</span></p>
        {verse.transliteration ? <p className="verse-card-transliteration" lang="ar-Latn">{verse.transliteration}</p> : null}
        <blockquote className="verse-card-translation"><p>{verse.translation}</p><cite>Saheeh International</cite></blockquote>
        <VerseActions surah={surah.id} verse={verse.id} transliteration={surah.transliteration} text={verse.text} translation={verse.translation} />
      </article>
      <nav className="verse-pager" aria-label="Nearby verses">
        {verse.id > 1 ? <Link className="ui-btn ui-btn-secondary" href={`/quran/${surah.id}/${verse.id - 1}`}><ChevronLeft size={16} aria-hidden="true" /> Verse {verse.id - 1}</Link> : <span />}
        {verse.id < surah.totalVerses ? <Link className="ui-btn ui-btn-secondary" href={`/quran/${surah.id}/${verse.id + 1}`}>Verse {verse.id + 1} <ChevronRight size={16} aria-hidden="true" /></Link> : null}
      </nav>
    </>
  );
}

export default function VersePage({ params }: Props) {
  return (
    <main className="quran-reader-page verse-page page-width">
      <Suspense fallback={<div className="verse-card verse-card-skeleton" aria-hidden="true" />}>
        <VerseContent params={params} />
      </Suspense>
      <QuranAttribution />
    </main>
  );
}
