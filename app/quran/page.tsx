import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { ArrowRight, BellRing, BookOpenText, Headphones, Languages } from "lucide-react";
import { getDailySelections, getSurahIndex } from "@/lib/quran/data";
import { quranTranslationLanguages, totalVerseCount } from "@/lib/quran/meta";
import { DailyVerseCard } from "@/app/quran/daily-verse-card";
import { QuranShortcuts } from "@/app/quran/quran-shortcuts";
import { SurahBrowser } from "@/app/quran/surah-browser";
import { QuranAttribution } from "@/app/quran/quran-attribution";
import { KhatamPlanner } from "@/app/quran/khatam-planner";

export const metadata = {
  title: "The Noble Qur'an",
  description: "Read all 114 surahs of the Qur'an in Arabic with transliteration and translations in ten languages, and listen verse by verse.",
  alternates: { canonical: "/quran" },
};

async function DailyVerse() {
  await connection();
  const selections = await getDailySelections(new Date()).catch(() => []);
  return <DailyVerseCard selections={selections} />;
}

export default async function QuranPage() {
  const surahs = await getSurahIndex();
  return (
    <main className="quran-page page-width">
      <section className="quran-hero" aria-labelledby="quran-title">
        <div className="quran-hero-copy">
          <p className="quran-kicker"><BookOpenText size={14} aria-hidden="true" /> Read · Listen · Reflect</p>
          <h1 id="quran-title">The Noble <em>Qur&apos;an.</em></h1>
          <p className="quran-hero-lede">Every surah in the original Arabic, with transliteration, translations in {quranTranslationLanguages.length} languages, word-by-word meanings, tafsir, verse-by-verse recitation and a memorisation mode.</p>
          <div className="quran-hero-actions">
            <Link className="ui-btn ui-btn-lg" href="/quran/1">Begin with Al-Fatihah <ArrowRight size={16} aria-hidden="true" /></Link>
            <Link className="ui-btn ui-btn-lg ui-btn-secondary" href="/reminders"><BellRing size={16} aria-hidden="true" /> Daily reminders</Link>
          </div>
          <dl className="quran-hero-stats">
            <div><dt>Surahs</dt><dd>114</dd></div>
            <div><dt>Verses</dt><dd>{totalVerseCount.toLocaleString("en")}</dd></div>
            <div><dt><Languages size={13} aria-hidden="true" /> Translations</dt><dd>{quranTranslationLanguages.length}</dd></div>
            <div><dt><Headphones size={13} aria-hidden="true" /> Recitation</dt><dd>Alafasy</dd></div>
          </dl>
        </div>
        <div className="quran-hero-art" aria-hidden="true">
          <span className="quran-hero-ring" />
          <span className="quran-hero-calligraphy quran-text" lang="ar" dir="rtl">ٱلْقُرْآنُ ٱلْكَرِيمُ</span>
          <span className="quran-hero-basmalah quran-text" lang="ar" dir="rtl">بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ</span>
        </div>
      </section>

      <Suspense fallback={<div className="daily-passages-skeleton" aria-hidden="true" />}>
        <DailyVerse />
      </Suspense>

      <QuranShortcuts surahs={surahs.map(({ id, transliteration, translation }) => ({ id, transliteration, translation }))} />
      <KhatamPlanner surahNames={Object.fromEntries(surahs.map(({ id, transliteration }) => [id, transliteration]))} />
      <SurahBrowser surahs={surahs} />
      <QuranAttribution />
    </main>
  );
}
