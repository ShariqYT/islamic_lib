import type { Metadata } from "next";
import Link from "next/link";
import { getDictionary } from "@/lib/i18n/server";
import { fill } from "@/lib/i18n/fill";
import { Suspense } from "react";
import { connection } from "next/server";
import { ArrowRight, BellRing, BookOpenText, Headphones, Languages } from "lucide-react";
import { getDailySelections, getSurahIndex } from "@/lib/quran/data";
import { quranTranslationLanguages, totalVerseCount } from "@/lib/quran/meta";
import { DailyVerseCard } from "@/app/[lang]/quran/daily-verse-card";
import { QuranShortcuts } from "@/app/[lang]/quran/quran-shortcuts";
import { SurahBrowser } from "@/app/[lang]/quran/surah-browser";
import { QuranAttribution } from "@/app/[lang]/quran/quran-attribution";
import { KhatamPlanner } from "@/app/[lang]/quran/khatam-planner";
import { pageMetadata } from "@/lib/seo/site";
import { isLocale } from "@/lib/i18n/locales";

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const { lang } = await params;
  return pageMetadata({
    path: "/quran",
    locale: isLocale(lang) ? lang : undefined,
    title: "The Noble Qur'an",
    description: "Read all 114 surahs of the Qur'an in Arabic with transliteration and translations in ten languages, and listen verse by verse.",
  });
}

async function DailyVerse() {
  await connection();
  const selections = await getDailySelections(new Date()).catch(() => []);
  return <DailyVerseCard selections={selections} />;
}

export default async function QuranPage() {
  const surahs = await getSurahIndex();
  const t = await getDictionary();
  const q = t.quran;
  return (
    <main className="quran-page page-width">
      <section className="quran-hero" aria-labelledby="quran-title">
        <div className="quran-hero-copy">
          <p className="quran-kicker"><BookOpenText size={14} aria-hidden="true" /> {q.kicker}</p>
          <h1 id="quran-title">{q.titleLine1} <em>{q.titleLine2}</em></h1>
          <p className="quran-hero-lede">{fill(q.lede, { count: quranTranslationLanguages.length })}</p>
          <div className="quran-hero-actions">
            <Link className="ui-btn ui-btn-lg" href="/quran/1">{q.begin} <ArrowRight size={16} aria-hidden="true" /></Link>
            <Link className="ui-btn ui-btn-lg ui-btn-secondary" href="/reminders"><BellRing size={16} aria-hidden="true" /> {q.dailyReminders}</Link>
          </div>
          <dl className="quran-hero-stats">
            <div><dt>{q.surahs}</dt><dd>114</dd></div>
            <div><dt>{q.verses}</dt><dd>{totalVerseCount.toLocaleString("en")}</dd></div>
            <div><dt><Languages size={13} aria-hidden="true" /> {q.translations}</dt><dd>{quranTranslationLanguages.length}</dd></div>
            <div><dt><Headphones size={13} aria-hidden="true" /> {q.recitation}</dt><dd>Alafasy + 4</dd></div>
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
