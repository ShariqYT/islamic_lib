"use client";
import { recordKhatamPosition, recordKhatamNextSurah, useKhatamPlan } from "@/app/(site)/quran/khatam-planner";
import { Toggle } from "@/app/ui/toggle";
import { morphSurface } from "@/app/ui/morph-surface";


import Link from "next/link";
import { FeedbackDialog } from "@/app/ui/feedback-dialog";
import { useI18n } from "@/app/ui/i18n";
import { fill } from "@/lib/i18n/fill";
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type FormEvent } from "react";
import {
  ArrowLeft, ArrowRight, BookOpenText, Bookmark, BookmarkCheck, Brain, Check, ChevronLeft, ChevronRight, Copy, Languages, LoaderCircle,
  Flag, Minus, Pause, Play, Plus, Repeat1, Share2, SkipBack, SkipForward, Square,
} from "lucide-react";
import type { Surah, SurahSummary } from "@/lib/quran/data";
import { quranTranslationLanguages, showsBasmalahHeader, translationDirection, translationLanguage, type QuranTranslationCode } from "@/lib/quran/meta";
import { QuranReciterSelect, useQuranReciter } from "@/app/ui/quran-reciter-select";
import { quranReciter } from "@/lib/quran/reciters";
import { SelectField } from "@/app/ui/select";
import { useHydrated } from "@/app/ui/use-hydrated";
import { showToast } from "@/app/ui/toast-viewport";
import { saveLastRead, useQuranBookmarks, useQuranPreferences } from "@/app/(site)/quran/quran-storage";
import { useRecitation } from "@/app/(site)/quran/use-recitation";
import { tafsirFor } from "@/lib/quran/tafsir";
import { TafsirDrawer } from "@/app/(site)/quran/[surah]/tafsir-drawer";
import { HifzPanel } from "@/app/(site)/quran/[surah]/hifz-panel";
import { useWordByWord, WordByWordRow } from "@/app/(site)/quran/[surah]/word-by-word";
import { ShareCardDialog, type ShareRequest } from "@/app/ui/share-card-dialog";

/** The basmalah exactly as it appears in the bundled Uthmani text (1:1). */
const basmalah = "بِسۡمِ ٱللَّهِ ٱلرَّحۡمَٰنِ ٱلرَّحِيمِ";
const arabicSizes = ["1.55rem", "1.85rem", "2.15rem", "2.55rem", "3rem"];
const arabicDigits = (value: number) => String(value).replace(/\d/g, (digit) => "٠١٢٣٤٥٦٧٨٩"[Number(digit)]);

type TranslationLines = Record<number, string>;
const translationCache = new Map<string, Promise<TranslationLines>>();

function loadTranslation(surah: number, language: QuranTranslationCode) {
  const key = `${surah}:${language}`;
  let request = translationCache.get(key);
  if (!request) {
    request = fetch(`/api/quran/chapters/${surah}?lang=${language}`)
      .then(async (response) => {
        const body = await response.json() as { verses?: Array<{ id: number; translation: string }>; error?: string };
        if (!response.ok || !body.verses) throw new Error(body.error ?? "The translation could not be loaded.");
        return Object.fromEntries(body.verses.map((verse) => [verse.id, verse.translation])) as TranslationLines;
      });
    request.catch(() => translationCache.delete(key));
    translationCache.set(key, request);
  }
  return request;
}

export function QuranReader({ surah, previous, next }: { surah: Surah; previous: SurahSummary | null; next: SurahSummary | null }) {
  const hydrated = useHydrated();
  const { plan: khatamPlan } = useKhatamPlan();
  const [readingVerse, setReadingVerse] = useState<number | null>(null);
  const { t } = useI18n();
  const q = t.quran;
  const [preferences, setPreferences] = useQuranPreferences();
  const { bookmarks, toggle: toggleBookmark } = useQuranBookmarks();
  const [reciter, setReciter] = useQuranReciter();
  const recitation = useRecitation(reciter);
  const [translations, setTranslations] = useState<Partial<Record<QuranTranslationCode, TranslationLines>>>({});
  const [failed, setFailed] = useState<Partial<Record<QuranTranslationCode, string>>>({});
  const [copiedVerse, setCopiedVerse] = useState<number | null>(null);
  const [jumpTo, setJumpTo] = useState("");
  const [tafsirVerse, setTafsirVerse] = useState<number | null>(null);
  const [reportVerse, setReportVerse] = useState<number | null>(null);
  const [hifzOpen, setHifzOpen] = useState(false);
  const [hifzMounted, setHifzMounted] = useState(false);
  const [shareRequest, setShareRequest] = useState<ShareRequest | null>(null);
  const [revealed, setRevealed] = useState<ReadonlySet<number>>(() => new Set());
  const listRef = useRef<HTMLOListElement>(null);
  const hifzOrigin = useRef<HTMLButtonElement | null>(null);
  const hifzSurface = useRef<HTMLDivElement | null>(null);
  const shareOrigin = useRef<HTMLButtonElement | null>(null);
  const reportOrigin = useRef<HTMLButtonElement | null>(null);
  const tafsirOrigin = useRef<HTMLButtonElement | null>(null);

  const code: QuranTranslationCode = hydrated ? preferences.translation : "en";
  const lines = code === "en" ? null : translations[code];
  const translationLoading = code !== "en" && !lines && !failed[code];
  const language = translationLanguage(code);
  const bookmarked = new Set(bookmarks.filter((item) => item.surah === surah.id).map((item) => item.verse));
  const activeVerse = recitation.state.surah === surah.id ? recitation.state.verse : null;
  const wordByWord = hydrated && preferences.wordByWord;
  const words = useWordByWord(surah.id, wordByWord);
  const hideArabic = hydrated && preferences.hideArabic;
  const tafsirEdition = tafsirFor(preferences.tafsir, code);
  const hifzSession = recitation.state.surah === surah.id ? recitation.state.hifz : null;

  useLayoutEffect(() => {
    if (hifzOpen && hifzMounted) morphSurface("memorise", hifzOrigin.current, hifzSurface.current);
  }, [hifzOpen, hifzMounted]);

  useEffect(() => {
    if (hifzOpen || hifzSession) return;
    const timer = window.setTimeout(() => setHifzMounted(false), 410);
    return () => window.clearTimeout(timer);
  }, [hifzOpen, hifzSession]);

  // Fetch a non-English translation the first time it is chosen.
  useEffect(() => {
    if (code === "en" || translations[code] || failed[code]) return;
    let cancelled = false;
    loadTranslation(surah.id, code)
      .then((loaded) => { if (!cancelled) setTranslations((current) => ({ ...current, [code]: loaded })); })
      .catch((error: unknown) => {
        if (cancelled) return;
        const message = error instanceof Error ? error.message : "The translation could not be loaded.";
        setFailed((current) => ({ ...current, [code]: message }));
        showToast(`${translationLanguage(code).label} translation unavailable`, "error", { description: message });
      });
    return () => { cancelled = true; };
  }, [code, failed, surah.id, translations]);

  // Remember the verse at the top of the screen as the place to continue from.
  useEffect(() => {
    const list = listRef.current;
    if (!list || typeof IntersectionObserver === "undefined") return;
    let timer = 0;
    const visible = new Map<number, number>();
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        const verse = Number((entry.target as HTMLElement).dataset.verse);
        if (entry.isIntersecting) visible.set(verse, entry.boundingClientRect.top);
        else visible.delete(verse);
      }
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        const first = [...visible.keys()].sort((left, right) => left - right)[0];
        if (first) { saveLastRead(surah.id, first); recordKhatamPosition(surah.id, first); setReadingVerse(first); }
      }, 900);
    }, { rootMargin: "-20% 0px -55% 0px" });
    list.querySelectorAll<HTMLElement>("[data-verse]").forEach((element) => observer.observe(element));
    return () => { observer.disconnect(); window.clearTimeout(timer); };
  }, [surah.id]);

  // Keep the verse being recited in view.
  useEffect(() => {
    if (activeVerse === null || !preferences.autoScroll) return;
    const element = document.getElementById(`v-${activeVerse}`);
    if (!element) return;
    const rect = element.getBoundingClientRect();
    if (rect.top < 90 || rect.bottom > window.innerHeight - 140) {
      element.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "center" });
    }
  }, [activeVerse, preferences.autoScroll]);

  function translationFor(verseId: number, fallback: string) {
    return lines?.[verseId] ?? fallback;
  }

  async function copyVerse(verseId: number) {
    const verse = surah.verses[verseId - 1];
    if (!verse) return;
    const text = `${verse.text}\n\n“${translationFor(verse.id, verse.translation)}”\n— Qur'an ${surah.id}:${verse.id} (${surah.transliteration})`;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedVerse(verseId);
      window.setTimeout(() => setCopiedVerse((current) => current === verseId ? null : current), 1600);
    } catch {
      showToast("Couldn't copy the verse", "error");
    }
  }

  function shareVerse(verseId: number) {
    const verse = surah.verses[verseId - 1];
    if (!verse) return;
    const translation = translationFor(verse.id, verse.translation);
    setShareRequest({
      title: `${surah.transliteration} ${surah.id}:${verse.id}`,
      text: `“${translation}” — Qur'an ${surah.id}:${verse.id}`,
      path: `/quran/${surah.id}/${verse.id}`,
      filename: `quran-${surah.id}-${verse.id}.png`,
      card: {
        kicker: "The Noble Qur'an",
        primary: { text: verse.text, script: "quran" },
        secondary: translation,
        secondaryScript: code === "ur" ? "urdu" : "latin",
        reference: `${surah.transliteration} · ${surah.id}:${verse.id}`,
        tone: "quran",
      },
    });
  }

  function bookmark(verseId: number) {
    const added = toggleBookmark(surah.id, verseId);
    showToast(added ? "Verse bookmarked" : "Bookmark removed", "success", { description: `${surah.transliteration} ${surah.id}:${verseId}` });
  }

  function toggleReveal(verseId: number) {
    setRevealed((current) => {
      const next = new Set(current);
      if (next.has(verseId)) next.delete(verseId);
      else next.add(verseId);
      return next;
    });
  }

  function recite(verseId: number) {
    if (activeVerse === verseId) { recitation.toggle(); return; }
    recitation.play(surah.id, verseId, { single: false });
  }

  function jump(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const verse = Number(jumpTo);
    if (!Number.isInteger(verse) || verse < 1 || verse > surah.totalVerses) {
      showToast(`Choose a verse from 1 to ${surah.totalVerses}`, "error");
      return;
    }
    window.history.replaceState(null, "", `#v-${verse}`);
    document.getElementById(`v-${verse}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
    document.getElementById(`v-${verse}`)?.animate?.([{ backgroundColor: "color-mix(in srgb, var(--ui-primary) 18%, transparent)" }, { backgroundColor: "transparent" }], { duration: 1800, easing: "ease-out" });
    setJumpTo("");
  }

  return (
    <>
      <span className="quran-progress" aria-hidden="true" />
      <header className="surah-hero">
        <nav className="surah-crumbs" aria-label="Breadcrumb">
          <Link href="/quran"><ArrowLeft size={14} aria-hidden="true" /> {q.allSurahs}</Link>
          <span aria-hidden="true">/</span>
          <span>{fill(q.surah, { number: surah.id })}</span>
        </nav>
        <div className="surah-hero-main">
          <span className="surah-hero-number" aria-hidden="true"><span>{surah.id}</span></span>
          <div className="surah-hero-copy">
            <h1>
              <span className="surah-hero-title">{surah.transliteration}</span>
              <span className="surah-hero-arabic quran-text" lang="ar" dir="rtl">{surah.name}</span>
            </h1>
            <p>{surah.translation} · {surah.type === "meccan" ? q.meccan : q.medinan} · {fill(q.versesCount, { count: surah.totalVerses })}</p>
          </div>
        </div>
        <div className="surah-hero-actions">
          <button className="ui-btn ui-btn-lg" type="button" onClick={() => activeVerse !== null ? recitation.toggle() : recitation.play(surah.id, 1)}>
            {activeVerse !== null && recitation.state.playing ? <><Pause size={16} aria-hidden="true" /> {q.pause}</> : <><Play size={16} aria-hidden="true" /> {activeVerse !== null ? q.resume : q.listen}</>}
          </button>
          <div className="surah-hero-steps">
            {previous ? <Link className="ui-btn ui-btn-secondary" href={`/quran/${previous.id}`} aria-label={`Previous surah: ${previous.transliteration}`}><ChevronLeft size={16} aria-hidden="true" /> {previous.transliteration}</Link> : null}
            {next ? <Link className="ui-btn ui-btn-secondary" href={`/quran/${next.id}`} onClick={(event) => { if (!event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey && event.button === 0) recordKhatamNextSurah(surah.id); }} aria-label={`Next surah: ${next.transliteration}`}>{next.transliteration} <ChevronRight size={16} aria-hidden="true" /></Link> : null}
          </div>
        </div>
      </header>

      {khatamPlan ? <div className="quran-reading-progress"><div><strong>Khatam reading</strong><span>{readingVerse ? `Surah ${surah.id} · verse ${readingVerse} of ${surah.totalVerses}` : `Surah ${surah.id} · ${surah.totalVerses} verses`}</span></div><Link href="/quran#khatam-title">{khatamPlan.done.length} of {khatamPlan.days} portions <ArrowRight size={14} aria-hidden="true" /></Link><div className="quran-reading-meter" role="progressbar" aria-label="Current position in surah" aria-valuemin={1} aria-valuemax={surah.totalVerses} aria-valuenow={readingVerse ?? 1}><span style={{ width: `${Math.max(0, Math.min(100, ((readingVerse ?? 1) / surah.totalVerses) * 100))}%` }} /></div><small>Position in this surah. Moving to the next surah marks this surah as read.</small></div> : null}
      <QuranReciterSelect value={reciter} onChange={(value) => { recitation.stop(); setReciter(value); }} />
      <div className="quran-toolbar" role="toolbar" aria-label="Reading settings">
        <div className="quran-toolbar-group">
          <span className="quran-toolbar-label"><Languages size={14} aria-hidden="true" /> {q.translation}</span>
          <SelectField
            id="quran-translation"
            aria-label={q.translation}
            size="sm"
            value={code}
            onValueChange={(value) => setPreferences({ translation: value as QuranTranslationCode })}
            options={quranTranslationLanguages.map((item) => ({ value: item.code, label: `${item.label} · ${item.translator}` }))}
          />
          {translationLoading ? <LoaderCircle className="ui-spinner" size={15} aria-label="Loading translation" /> : null}
        </div>
        <div className="quran-toolbar-group">
          <Toggle className="quran-toggle" type="button" pressed={preferences.showTranslation} onClick={() => setPreferences({ showTranslation: !preferences.showTranslation })}>{q.translation}</Toggle>
          <Toggle className="quran-toggle" type="button" pressed={preferences.showTransliteration} onClick={() => setPreferences({ showTransliteration: !preferences.showTransliteration })}>{q.transliteration}</Toggle>
          <Toggle className="quran-toggle" type="button" pressed={wordByWord} onClick={() => setPreferences({ wordByWord: !preferences.wordByWord })} >{q.wordByWord}</Toggle>
          <Toggle className="quran-toggle" type="button" pressed={preferences.autoScroll} onClick={() => setPreferences({ autoScroll: !preferences.autoScroll })} >{q.followRecitation}</Toggle>
          <Toggle className="quran-toggle quran-toggle-accent" type="button" pressed={hifzOpen || Boolean(hifzSession)} aria-expanded={hifzOpen} aria-controls="hifz-panel" onClick={(event) => { hifzOrigin.current = event.currentTarget; if (!hifzOpen) setHifzMounted(true); else if (!hifzSession) morphSurface("memorise", hifzOrigin.current, hifzSurface.current, true); setHifzOpen(!hifzOpen); }}><Brain size={14} aria-hidden="true" /> {q.memorise}</Toggle>
        </div>
        <div className="quran-toolbar-group quran-size" aria-label="Arabic text size">
          <button className="ui-icon-btn" type="button" disabled={preferences.arabicSize <= 0} onClick={() => setPreferences({ arabicSize: preferences.arabicSize - 1 })} aria-label="Smaller Arabic text"><Minus size={14} aria-hidden="true" /></button>
          <span className="quran-size-sample quran-text" lang="ar" aria-hidden="true">أ</span>
          <button className="ui-icon-btn" type="button" disabled={preferences.arabicSize >= arabicSizes.length - 1} onClick={() => setPreferences({ arabicSize: preferences.arabicSize + 1 })} aria-label="Larger Arabic text"><Plus size={14} aria-hidden="true" /></button>
        </div>
        <form className="quran-toolbar-group quran-jump" onSubmit={jump}>
          <label className="visually-hidden" htmlFor="quran-jump">{q.goToVerse}</label>
          <input id="quran-jump" className="ui-input" type="number" inputMode="numeric" min={1} max={surah.totalVerses} placeholder={`Verse 1–${surah.totalVerses}`} value={jumpTo} onChange={(event) => setJumpTo(event.target.value)} />
          <button className="ui-btn ui-btn-secondary ui-btn-sm" type="submit">{q.go}</button>
        </form>
      </div>

      {hifzMounted || hifzSession ? (
        <div ref={hifzSurface} id="hifz-panel" data-state={hifzOpen || hifzSession ? "open" : "closed"} inert={!hifzOpen && !hifzSession}>
          <HifzPanel
            totalVerses={surah.totalVerses}
            initialStart={activeVerse ?? 1}
            session={hifzSession}
            hideArabic={hideArabic}
            onHideArabic={(hide) => { setPreferences({ hideArabic: hide }); setRevealed(new Set()); }}
            onStart={(plan) => recitation.playRange(surah.id, plan)}
            onStop={recitation.stop}
          />
        </div>
      ) : null}

      {failed[code] ? <p className="quran-translation-note" role="status">{language.label} couldn’t load, so English is shown instead.</p> : null}
      {wordByWord && words.failed ? <p className="quran-translation-note" role="status">Word-by-word meanings couldn’t load. Check your connection and try again.</p> : null}

      {showsBasmalahHeader(surah.id) ? <p className="quran-basmalah quran-text" lang="ar" dir="rtl">{basmalah}</p> : null}

      <ol ref={listRef} className="quran-verses" data-hide-arabic={hideArabic ? "true" : undefined} style={{ "--quran-arabic-size": arabicSizes[preferences.arabicSize] } as CSSProperties} aria-label={`${surah.transliteration} verses`}>
        {surah.verses.map((verse) => {
          const active = activeVerse === verse.id;
          const saved = bookmarked.has(verse.id);
          return (
            <li key={verse.id} id={`v-${verse.id}`} data-verse={verse.id} className="quran-verse" data-active={active ? "true" : undefined} data-bookmarked={saved ? "true" : undefined}>
              <div className="quran-verse-rail">
                <span className="quran-verse-number">{surah.id}:{verse.id}</span>
                <div className="quran-verse-actions">
                  <button className="ui-icon-btn" type="button" onClick={() => recite(verse.id)} aria-label={active && recitation.state.playing ? `Pause verse ${verse.id}` : `Recite from verse ${verse.id}`} title={active && recitation.state.playing ? "Pause" : "Recite from here"}>
                    {active && recitation.state.loading ? <LoaderCircle className="ui-spinner" size={15} aria-hidden="true" /> : active && recitation.state.playing ? <Pause size={15} aria-hidden="true" /> : <Play size={15} aria-hidden="true" />}
                  </button>
                  <Toggle className="ui-icon-btn" type="button" onClick={() => bookmark(verse.id)} pressed={saved} aria-label={saved ? `Remove bookmark from verse ${verse.id}` : `Bookmark verse ${verse.id}`} title={saved ? "Remove bookmark" : "Bookmark"}>
                    {saved ? <BookmarkCheck size={15} aria-hidden="true" /> : <Bookmark size={15} aria-hidden="true" />}
                  </Toggle>
                  <button className="ui-icon-btn" type="button" onClick={(event) => { tafsirOrigin.current = event.currentTarget; setTafsirVerse(verse.id); }} aria-label={`${q.tafsir} ${surah.id}:${verse.id}`} title={q.tafsir}>
                    <BookOpenText size={15} aria-hidden="true" />
                  </button>
                  <button className="ui-icon-btn" type="button" onClick={() => void copyVerse(verse.id)} aria-label={`Copy verse ${verse.id}`} title="Copy">
                    {copiedVerse === verse.id ? <Check size={15} aria-hidden="true" /> : <Copy size={15} aria-hidden="true" />}
                  </button>
                  <button className="ui-icon-btn" type="button" onClick={(event) => { shareOrigin.current = event.currentTarget; shareVerse(verse.id); }} aria-label={`Share verse ${verse.id}`} title="Share">
                    <Share2 size={15} aria-hidden="true" />
                  </button>
                  <button className="ui-icon-btn quran-report-btn" type="button" onClick={(event) => { reportOrigin.current = event.currentTarget; setReportVerse(verse.id); }} aria-haspopup="dialog" aria-label={fill(t.feedback.openVerse, { ref: `${surah.id}:${verse.id}` })} title={t.feedback.open}>
                    <Flag size={15} aria-hidden="true" />
                  </button>
                </div>
              </div>
              <div className="quran-verse-body">
                {hideArabic ? (
                  <Toggle className="quran-arabic quran-text quran-arabic-hidden" type="button" lang="ar" dir="rtl" data-revealed={revealed.has(verse.id) ? "true" : undefined} pressed={revealed.has(verse.id)} aria-label={revealed.has(verse.id) ? `Hide verse ${verse.id} again` : `Reveal verse ${verse.id}`} onClick={() => toggleReveal(verse.id)}>
                    <span aria-hidden={!revealed.has(verse.id)}>{verse.text}</span><span className="quran-ayah-end" aria-hidden="true">{arabicDigits(verse.id)}</span>
                  </Toggle>
                ) : (
                  <p className="quran-arabic quran-text" lang="ar" dir="rtl">
                    {verse.text}<span className="quran-ayah-end" aria-hidden="true">{arabicDigits(verse.id)}</span>
                  </p>
                )}
                {wordByWord ? (words.verses?.[verse.id - 1] ? <WordByWordRow text={verse.text} words={words.verses[verse.id - 1]} /> : words.loading ? <div className="wbw-row wbw-row-loading" aria-hidden="true" /> : null) : null}
                {preferences.showTransliteration && verse.transliteration ? <p className="quran-transliteration" lang="ar-Latn">{verse.transliteration}</p> : null}
                {preferences.showTranslation ? <p className="quran-translation" lang={code} dir={translationDirection(code)} data-loading={translationLoading ? "true" : undefined}>{translationFor(verse.id, verse.translation)}</p> : null}
              </div>
            </li>
          );
        })}
      </ol>

      <ShareCardDialog origin={shareOrigin} request={shareRequest} onClose={() => setShareRequest(null)} />

      <FeedbackDialog
        origin={reportOrigin}
        open={reportVerse !== null}
        onOpenChange={(open) => { if (!open) setReportVerse(null); }}
        target={reportVerse === null ? null : { type: "verse", ref: `${surah.id}:${reportVerse}`, label: `${surah.transliteration} ${surah.id}:${reportVerse}` }}
      />

      <TafsirDrawer
        origin={tafsirOrigin}
        open={tafsirVerse !== null}
        onOpenChange={(open) => { if (!open) setTafsirVerse(null); }}
        surah={{ id: surah.id, transliteration: surah.transliteration, totalVerses: surah.totalVerses }}
        verse={tafsirVerse ?? 1}
        onVerse={setTafsirVerse}
        edition={tafsirEdition}
        onEdition={(slug) => setPreferences({ tafsir: slug })}
      />

      <nav className="surah-pager" aria-label="More surahs">
        {previous ? <Link className="surah-pager-link" href={`/quran/${previous.id}`}><small><ArrowLeft size={13} aria-hidden="true" /> {q.previousSurah}</small><strong>{previous.id}. {previous.transliteration}</strong><span>{previous.translation}</span></Link> : <span />}
        {next ? <Link className="surah-pager-link surah-pager-next" href={`/quran/${next.id}`} onClick={(event) => { if (!event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey && event.button === 0) recordKhatamNextSurah(surah.id); }}><small>{q.nextSurah} <ArrowRight size={13} aria-hidden="true" /></small><strong>{next.id}. {next.transliteration}</strong><span>{next.translation}</span></Link> : null}
      </nav>

      {recitation.state.verse !== null && recitation.state.surah === surah.id ? (
        <div className="recitation-bar" role="region" aria-label="Recitation">
          <span className="recitation-bar-copy">
            <small>{hifzSession ? `${t.hifz.title} ${hifzSession.start}–${hifzSession.end} · ${hifzSession.verseRound}${hifzSession.verseRepeats ? `/${hifzSession.verseRepeats}` : ""}` : `${q.recitation} · ${quranReciter(reciter).name}`}</small>
            <strong>{surah.transliteration} {surah.id}:{recitation.state.verse}</strong>
          </span>
          <div className="recitation-bar-controls">
            <button className="ui-icon-btn" type="button" onClick={() => recitation.step(-1)} disabled={recitation.state.verse <= 1} aria-label="Previous verse"><SkipBack size={15} aria-hidden="true" /></button>
            <button className="recitation-bar-play" type="button" onClick={recitation.toggle} aria-label={recitation.state.playing ? "Pause recitation" : "Resume recitation"}>
              {recitation.state.loading ? <LoaderCircle className="ui-spinner" size={18} aria-hidden="true" /> : recitation.state.playing ? <Pause size={18} aria-hidden="true" /> : <Play size={18} aria-hidden="true" />}
            </button>
            <button className="ui-icon-btn" type="button" onClick={() => recitation.step(1)} disabled={recitation.state.verse >= surah.totalVerses} aria-label="Next verse"><SkipForward size={15} aria-hidden="true" /></button>
            <Toggle className="ui-icon-btn" type="button" pressed={recitation.state.repeat} onClick={() => recitation.setRepeat(!recitation.state.repeat)} aria-label="Repeat this verse" title="Repeat this verse"><Repeat1 size={15} aria-hidden="true" /></Toggle>
            <button className="ui-icon-btn" type="button" onClick={recitation.stop} aria-label="Stop recitation" title="Stop"><Square size={13} aria-hidden="true" /></button>
          </div>
        </div>
      ) : null}
    </>
  );
}
