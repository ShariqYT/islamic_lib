"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type CSSProperties, type FormEvent } from "react";
import {
  ArrowLeft, ArrowRight, Bookmark, BookmarkCheck, Check, ChevronLeft, ChevronRight, Copy, Languages, LoaderCircle,
  Minus, Pause, Play, Plus, Repeat1, Share2, SkipBack, SkipForward, Square,
} from "lucide-react";
import type { Surah, SurahSummary } from "@/lib/quran/data";
import { quranTranslationLanguages, showsBasmalahHeader, translationDirection, translationLanguage, type QuranTranslationCode } from "@/lib/quran/meta";
import { SelectField } from "@/app/ui/select";
import { useHydrated } from "@/app/ui/use-hydrated";
import { showToast } from "@/app/ui/toast-viewport";
import { saveLastRead, useQuranBookmarks, useQuranPreferences } from "@/app/quran/quran-storage";
import { useRecitation } from "@/app/quran/use-recitation";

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
  const [preferences, setPreferences] = useQuranPreferences();
  const { bookmarks, toggle: toggleBookmark } = useQuranBookmarks();
  const recitation = useRecitation();
  const [translations, setTranslations] = useState<Partial<Record<QuranTranslationCode, TranslationLines>>>({});
  const [failed, setFailed] = useState<Partial<Record<QuranTranslationCode, string>>>({});
  const [copiedVerse, setCopiedVerse] = useState<number | null>(null);
  const [jumpTo, setJumpTo] = useState("");
  const listRef = useRef<HTMLOListElement>(null);

  const code: QuranTranslationCode = hydrated ? preferences.translation : "en";
  const lines = code === "en" ? null : translations[code];
  const translationLoading = code !== "en" && !lines && !failed[code];
  const language = translationLanguage(code);
  const bookmarked = new Set(bookmarks.filter((item) => item.surah === surah.id).map((item) => item.verse));
  const activeVerse = recitation.state.surah === surah.id ? recitation.state.verse : null;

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
        if (first) saveLastRead(surah.id, first);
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

  async function shareVerse(verseId: number) {
    const verse = surah.verses[verseId - 1];
    if (!verse) return;
    const url = `${window.location.origin}/quran/${surah.id}#v-${verse.id}`;
    try {
      if (navigator.share) {
        await navigator.share({ title: `Qur'an ${surah.id}:${verse.id}`, text: `“${translationFor(verse.id, verse.translation)}” — ${surah.transliteration} ${surah.id}:${verse.id}`, url });
        return;
      }
      await navigator.clipboard.writeText(url);
      showToast("Verse link copied", "success", { description: `${surah.transliteration} ${surah.id}:${verse.id}` });
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
      showToast("Couldn't share right now", "error");
    }
  }

  function bookmark(verseId: number) {
    const added = toggleBookmark(surah.id, verseId);
    showToast(added ? "Verse bookmarked" : "Bookmark removed", "success", { description: `${surah.transliteration} ${surah.id}:${verseId}` });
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
          <Link href="/quran"><ArrowLeft size={14} aria-hidden="true" /> All surahs</Link>
          <span aria-hidden="true">/</span>
          <span>Surah {surah.id}</span>
        </nav>
        <div className="surah-hero-main">
          <span className="surah-hero-number" aria-hidden="true"><span>{surah.id}</span></span>
          <div className="surah-hero-copy">
            <h1>
              <span className="surah-hero-title">{surah.transliteration}</span>
              <span className="surah-hero-arabic quran-text" lang="ar" dir="rtl">{surah.name}</span>
            </h1>
            <p>{surah.translation} · {surah.type === "meccan" ? "Meccan" : "Medinan"} · {surah.totalVerses} verses</p>
          </div>
        </div>
        <div className="surah-hero-actions">
          <button className="ui-btn ui-btn-lg" type="button" onClick={() => activeVerse !== null ? recitation.toggle() : recitation.play(surah.id, 1)}>
            {activeVerse !== null && recitation.state.playing ? <><Pause size={16} aria-hidden="true" /> Pause recitation</> : <><Play size={16} aria-hidden="true" /> {activeVerse !== null ? "Resume recitation" : "Listen to the surah"}</>}
          </button>
          <div className="surah-hero-steps">
            {previous ? <Link className="ui-btn ui-btn-secondary" href={`/quran/${previous.id}`} aria-label={`Previous surah: ${previous.transliteration}`}><ChevronLeft size={16} aria-hidden="true" /> {previous.transliteration}</Link> : null}
            {next ? <Link className="ui-btn ui-btn-secondary" href={`/quran/${next.id}`} aria-label={`Next surah: ${next.transliteration}`}>{next.transliteration} <ChevronRight size={16} aria-hidden="true" /></Link> : null}
          </div>
        </div>
      </header>

      <div className="quran-toolbar" role="toolbar" aria-label="Reading settings">
        <div className="quran-toolbar-group">
          <span className="quran-toolbar-label"><Languages size={14} aria-hidden="true" /> Translation</span>
          <SelectField
            id="quran-translation"
            aria-label="Translation language"
            size="sm"
            value={code}
            onValueChange={(value) => setPreferences({ translation: value as QuranTranslationCode })}
            options={quranTranslationLanguages.map((item) => ({ value: item.code, label: `${item.label} · ${item.translator}` }))}
          />
          {translationLoading ? <LoaderCircle className="ui-spinner" size={15} aria-label="Loading translation" /> : null}
        </div>
        <div className="quran-toolbar-group">
          <button className="quran-toggle" type="button" aria-pressed={preferences.showTranslation} onClick={() => setPreferences({ showTranslation: !preferences.showTranslation })}>Translation</button>
          <button className="quran-toggle" type="button" aria-pressed={preferences.showTransliteration} onClick={() => setPreferences({ showTransliteration: !preferences.showTransliteration })}>Transliteration</button>
          <button className="quran-toggle" type="button" aria-pressed={preferences.autoScroll} onClick={() => setPreferences({ autoScroll: !preferences.autoScroll })} title="Scroll to the verse being recited">Follow recitation</button>
        </div>
        <div className="quran-toolbar-group quran-size" aria-label="Arabic text size">
          <button className="ui-icon-btn" type="button" disabled={preferences.arabicSize <= 0} onClick={() => setPreferences({ arabicSize: preferences.arabicSize - 1 })} aria-label="Smaller Arabic text"><Minus size={14} aria-hidden="true" /></button>
          <span className="quran-size-sample quran-text" lang="ar" aria-hidden="true">أ</span>
          <button className="ui-icon-btn" type="button" disabled={preferences.arabicSize >= arabicSizes.length - 1} onClick={() => setPreferences({ arabicSize: preferences.arabicSize + 1 })} aria-label="Larger Arabic text"><Plus size={14} aria-hidden="true" /></button>
        </div>
        <form className="quran-toolbar-group quran-jump" onSubmit={jump}>
          <label className="visually-hidden" htmlFor="quran-jump">Go to verse</label>
          <input id="quran-jump" className="ui-input" type="number" inputMode="numeric" min={1} max={surah.totalVerses} placeholder={`Verse 1–${surah.totalVerses}`} value={jumpTo} onChange={(event) => setJumpTo(event.target.value)} />
          <button className="ui-btn ui-btn-secondary ui-btn-sm" type="submit">Go</button>
        </form>
      </div>

      {failed[code] ? <p className="quran-translation-note" role="status">{language.label} couldn’t load, so English is shown instead.</p> : null}

      {showsBasmalahHeader(surah.id) ? <p className="quran-basmalah quran-text" lang="ar" dir="rtl">{basmalah}</p> : null}

      <ol ref={listRef} className="quran-verses" style={{ "--quran-arabic-size": arabicSizes[preferences.arabicSize] } as CSSProperties} aria-label={`${surah.transliteration} verses`}>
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
                  <button className="ui-icon-btn" type="button" onClick={() => bookmark(verse.id)} aria-pressed={saved} aria-label={saved ? `Remove bookmark from verse ${verse.id}` : `Bookmark verse ${verse.id}`} title={saved ? "Remove bookmark" : "Bookmark"}>
                    {saved ? <BookmarkCheck size={15} aria-hidden="true" /> : <Bookmark size={15} aria-hidden="true" />}
                  </button>
                  <button className="ui-icon-btn" type="button" onClick={() => void copyVerse(verse.id)} aria-label={`Copy verse ${verse.id}`} title="Copy">
                    {copiedVerse === verse.id ? <Check size={15} aria-hidden="true" /> : <Copy size={15} aria-hidden="true" />}
                  </button>
                  <button className="ui-icon-btn" type="button" onClick={() => void shareVerse(verse.id)} aria-label={`Share verse ${verse.id}`} title="Share">
                    <Share2 size={15} aria-hidden="true" />
                  </button>
                </div>
              </div>
              <div className="quran-verse-body">
                <p className="quran-arabic quran-text" lang="ar" dir="rtl">
                  {verse.text}<span className="quran-ayah-end" aria-hidden="true">{arabicDigits(verse.id)}</span>
                </p>
                {preferences.showTransliteration && verse.transliteration ? <p className="quran-transliteration" lang="ar-Latn">{verse.transliteration}</p> : null}
                {preferences.showTranslation ? <p className="quran-translation" lang={code} dir={translationDirection(code)} data-loading={translationLoading ? "true" : undefined}>{translationFor(verse.id, verse.translation)}</p> : null}
              </div>
            </li>
          );
        })}
      </ol>

      <nav className="surah-pager" aria-label="More surahs">
        {previous ? <Link className="surah-pager-link" href={`/quran/${previous.id}`}><small><ArrowLeft size={13} aria-hidden="true" /> Previous surah</small><strong>{previous.id}. {previous.transliteration}</strong><span>{previous.translation}</span></Link> : <span />}
        {next ? <Link className="surah-pager-link surah-pager-next" href={`/quran/${next.id}`}><small>Next surah <ArrowRight size={13} aria-hidden="true" /></small><strong>{next.id}. {next.transliteration}</strong><span>{next.translation}</span></Link> : null}
      </nav>

      {recitation.state.verse !== null && recitation.state.surah === surah.id ? (
        <div className="recitation-bar" role="region" aria-label="Recitation">
          <span className="recitation-bar-copy">
            <small>Reciting · Mishary Alafasy</small>
            <strong>{surah.transliteration} {surah.id}:{recitation.state.verse}</strong>
          </span>
          <div className="recitation-bar-controls">
            <button className="ui-icon-btn" type="button" onClick={() => recitation.step(-1)} disabled={recitation.state.verse <= 1} aria-label="Previous verse"><SkipBack size={15} aria-hidden="true" /></button>
            <button className="recitation-bar-play" type="button" onClick={recitation.toggle} aria-label={recitation.state.playing ? "Pause recitation" : "Resume recitation"}>
              {recitation.state.loading ? <LoaderCircle className="ui-spinner" size={18} aria-hidden="true" /> : recitation.state.playing ? <Pause size={18} aria-hidden="true" /> : <Play size={18} aria-hidden="true" />}
            </button>
            <button className="ui-icon-btn" type="button" onClick={() => recitation.step(1)} disabled={recitation.state.verse >= surah.totalVerses} aria-label="Next verse"><SkipForward size={15} aria-hidden="true" /></button>
            <button className="ui-icon-btn" type="button" aria-pressed={recitation.state.repeat} onClick={() => recitation.setRepeat(!recitation.state.repeat)} aria-label="Repeat this verse" title="Repeat this verse"><Repeat1 size={15} aria-hidden="true" /></button>
            <button className="ui-icon-btn" type="button" onClick={recitation.stop} aria-label="Stop recitation" title="Stop"><Square size={13} aria-hidden="true" /></button>
          </div>
        </div>
      ) : null}
    </>
  );
}
