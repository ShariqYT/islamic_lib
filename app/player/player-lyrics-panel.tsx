"use client";

import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import { GoogleTranslationControl } from "@/app/ui/google-translation-control";
import { lyricsText, translationLanguage, type TranslationLanguage } from "@/lib/translation/shared";
import { Captions, LoaderCircle, X } from "lucide-react";
import { buildWordStartTimes, getCurrentWordIndex } from "@/lib/lyrics/word-timing";
import { centeredLyricScroll } from "@/lib/player/lyrics-scroll";
import { SelectField } from "@/app/ui/select";
import { hasArabicScript, isRightToLeft, languageTag } from "@/lib/i18n/language";

type LyricLine = {
  startMs: number;
  text: string;
  wordStartMs?: number[];
  transliteration?: string;
  translation?: string;
  translationWordStartMs?: number[];
};
type Lyrics = {
  language: string;
  translationLanguage?: string;
  lines: LyricLine[];
  unsyncedText?: string;
  unsyncedTranslation?: string;
};

export function PlayerLyricsPanel({
  slug,
  positionSeconds,
  onSeek,
  onClose,
  variant = "floating",
  onEmpty,
}: {
  slug: string;
  positionSeconds: number;
  onSeek: (seconds: number) => void;
  onClose?: () => void;
  /** "embedded" renders inside the now-playing panels: larger live lines and no own close button. */
  variant?: "floating" | "embedded";
  /** Called once when the recording turns out to have no lyrics. */
  onEmpty?: () => void;
}) {
  const [lyrics, setLyrics] = useState<Lyrics | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [retryKey, setRetryKey] = useState(0);
  const [selectedLanguage, setSelectedLanguage] = useState("original");
  const [generated, setGenerated] = useState<{ lines: string[]; target: TranslationLanguage } | null>(null);
  const lineRefs = useRef(new Map<number, HTMLButtonElement>());
  const onEmptyRef = useRef(onEmpty);
  useEffect(() => { onEmptyRef.current = onEmpty; }, [onEmpty]);

  useEffect(() => {
    const controller = new AbortController();
    fetch(`/api/catalog/tracks/${encodeURIComponent(slug)}/lyrics`, { signal: controller.signal })
      .then(async (response) => {
        const result = await response.json() as { lyrics?: Lyrics | null; error?: string };
        if (!response.ok) throw new Error(result.error ?? "Could not load lyrics.");
        setLyrics(result.lyrics ?? null);
        const loaded = result.lyrics;
        if (!loaded || (!loaded.lines.length && !loaded.unsyncedText && !loaded.unsyncedTranslation)) onEmptyRef.current?.();
      })
      .catch((loadError: unknown) => {
        if (controller.signal.aborted) return;
        setLyrics(null);
        setError(loadError instanceof Error ? loadError.message : "Could not load lyrics.");
      })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [slug, retryKey]);

  const activeIndex = useMemo(() => {
    if (!lyrics?.lines.length) return -1;
    let active = -1;
    for (let index = 0; index < lyrics.lines.length; index += 1) {
      if (lyrics.lines[index].startMs <= positionSeconds * 1_000) active = index;
      else break;
    }
    return active;
  }, [lyrics, positionSeconds]);

  const hasTranslation = Boolean(lyrics?.unsyncedTranslation || lyrics?.lines.some((line) => line.translation));
  const translationLabel = lyrics?.translationLanguage || "Translation";
  const showingTranslation = selectedLanguage !== "original";
  const showingGoogle = selectedLanguage === "google" && generated !== null;
  const textFor = (line: LyricLine, index: number) => showingGoogle ? generated.lines[index] : showingTranslation ? line.translation || "Translation unavailable for this line." : line.text;
  const activeLine = activeIndex >= 0 ? lyrics?.lines[activeIndex] : undefined;
  const activeText = activeLine
    ? textFor(activeLine, activeIndex)
    : "";
  const activeWords = splitLyricWords(activeText);
  const previousDurationMs = activeIndex > 0 && lyrics?.lines[activeIndex - 1]
    ? activeLine!.startMs - lyrics.lines[activeIndex - 1].startMs
    : undefined;
  const activeWordStartMs = activeLine ? buildWordStartTimes({
    startMs: activeLine.startMs,
    endMs: lyrics?.lines[activeIndex + 1]?.startMs,
    previousDurationMs,
    wordCount: activeWords.length,
    explicitStartMs: showingGoogle ? undefined : showingTranslation ? activeLine.translationWordStartMs : activeLine.wordStartMs,
  }) : [];
  const activeWordIndex = getCurrentWordIndex(activeWordStartMs, positionSeconds * 1_000);

  const contentRef = useRef<HTMLDivElement>(null);
  const userScrolledAt = useRef(0);

  // Follow the active line inside the lyrics scroller only (never the page), and pause following for a
  // few seconds after the listener scrolls by hand.
  useEffect(() => {
    if (activeIndex < 0) return;
    const element = lineRefs.current.get(activeIndex);
    const container = contentRef.current;
    if (!element || !container || Date.now() - userScrolledAt.current < 4_000) return;
    const box = container.getBoundingClientRect();
    const line = element.getBoundingClientRect();
    const top = centeredLyricScroll({ top: box.top + container.clientTop, height: container.clientHeight, scrollTop: container.scrollTop, scrollHeight: container.scrollHeight }, { top: line.top, height: line.height });
    container.scrollTo({ top: Math.max(0, top), behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
  }, [activeIndex]);

  const lyricLang = showingGoogle ? generated.target : showingTranslation ? languageTag(lyrics?.translationLanguage) : languageTag(lyrics?.language);
  // Right-to-left lyrics keep their transliteration on the same edge so each pair reads as one line.
  const displayedLanguage = showingGoogle ? generated.target : showingTranslation ? lyrics?.translationLanguage : lyrics?.language;
  const lyricsRtl = isRightToLeft(displayedLanguage) || (!displayedLanguage && hasArabicScript(lyrics?.lines[0]?.text));

  return <section className={`player-lyrics${variant === "embedded" ? " player-lyrics-embedded" : ""}`} aria-label="Lyrics" aria-busy={loading}>
    <header className="player-lyrics-heading">
      {variant === "floating" ? <h2><Captions size={18} aria-hidden="true" /> Lyrics</h2> : <span className="player-lyrics-label">{lyrics?.lines.length ? "Live lyrics" : "Lyrics"}{lyrics?.language ? ` · ${lyrics.language}` : ""}</span>}
      <div className="player-lyrics-tools">
        {hasTranslation || generated ? (
          <SelectField
            id="player-lyrics-language"
            aria-label="Lyrics language"
            size="sm"
            className="player-lyrics-language"
            value={selectedLanguage}
            onValueChange={setSelectedLanguage}
            options={[
              { value: "original", label: `Original${lyrics?.language ? ` · ${lyrics.language}` : ""}` },
              ...(hasTranslation ? [{ value: "translation", label: translationLabel }] : []),
              ...(generated ? [{ value: "google", label: `${translationLanguage(generated.target)?.name} · Google · unreviewed` }] : []),
            ]}
          />
        ) : null}
        {onClose ? <button type="button" onClick={onClose} aria-label="Close lyrics"><X size={17} aria-hidden="true" /></button> : null}
      </div>
    </header>
    <div className="player-lyrics-content" ref={contentRef} tabIndex={0} onPointerDown={() => { userScrolledAt.current = Date.now(); }} onKeyDown={(event) => { if (["ArrowDown", "ArrowUp", "PageDown", "PageUp", "Home", "End", " "].includes(event.key)) userScrolledAt.current = Date.now(); }} onWheel={() => { userScrolledAt.current = Date.now(); }} onTouchMove={() => { userScrolledAt.current = Date.now(); }}>
      {loading ? <div className="player-lyrics-loading"><LoaderCircle className="is-spinning" size={18} aria-hidden="true" /> Loading lyrics</div>
        : error ? <div className="player-lyrics-empty" role="status"><p>{error}</p><button className="button button-outline" type="button" onClick={() => { setLoading(true); setError(""); setRetryKey((key) => key + 1); }}>Retry lyrics</button></div>
          : !lyrics || (!lyrics.lines.length && !lyrics.unsyncedText && !lyrics.unsyncedTranslation)
            ? <p className="player-lyrics-empty">Lyrics have not been added for this recording.</p>
            : <>
              {lyrics.lines.length > 0 && <ol className="player-lyrics-lines" aria-label="Synchronized lyrics">
                {lyrics.lines.map((line, index) => {
                  const lineText = textFor(line, index);
                  return <li key={`${line.startMs}-${index}`} className={activeIndex === index ? "lyric-active" : index === activeIndex + 1 ? "lyric-next" : index < activeIndex ? "lyric-past" : undefined} aria-current={activeIndex === index ? "time" : undefined}>
                  <button ref={(element) => { if (element) lineRefs.current.set(index, element); else lineRefs.current.delete(index); }} type="button" data-rtl={lyricsRtl || undefined} onClick={() => onSeek(line.startMs / 1_000)} aria-label={`Seek to ${formatLyricTime(line.startMs)}: ${lineText}`}>
                    <span className="player-lyric-time">{formatLyricTime(line.startMs)}</span>
                    <span className="player-lyric-copy">
                      <span className="player-lyric-words" dir="auto" lang={lyricLang}>{renderWordTokens(lineText, (wordIndex) => index < activeIndex
                        ? "completed"
                        : index > activeIndex
                          ? "upcoming"
                          : wordIndex < activeWordIndex
                            ? "spoken"
                            : wordIndex === activeWordIndex ? "active" : "upcoming")}</span>
                      {!showingTranslation && line.transliteration && <small dir="ltr" lang={lyricLang ? `${lyricLang}-Latn` : undefined}>{line.transliteration}</small>}
                    </span>
                  </button>
                </li>})}
              </ol>}
              {!showingTranslation && lyrics.unsyncedText && <p className="player-lyrics-unsynced" dir="auto" lang={languageTag(lyrics.language)}>{lyrics.unsyncedText}</p>}
              {showingTranslation && !showingGoogle && lyrics.unsyncedTranslation && <p className="player-lyrics-unsynced" dir="auto" lang={languageTag(lyrics.translationLanguage)}>{lyrics.unsyncedTranslation}</p>}
              {showingGoogle && lyrics.unsyncedText && <p className="player-lyrics-unsynced" dir={translationLanguage(generated.target)?.dir} lang={generated.target}>{generated.lines[lyrics.lines.length]}</p>}
            </>}
    </div>
    {showingGoogle && <p className="player-lyrics-sync-note">{translationLanguage(generated.target)?.name} · Google translation / unreviewed. Timings follow original lines, not translated word timestamps.</p>}
    {lyrics && !loading && !error && <GoogleTranslationControl scope="lyrics" slug={slug} source={lyricsText(lyrics)} onResult={(lines, target) => { setGenerated({ lines, target }); setSelectedLanguage("google"); }} onReset={() => setSelectedLanguage("original")} />}
    {lyrics?.lines.length ? <p className="player-lyrics-sync-note">Automatic word pacing is an estimate; manually captured line starts are closer. Tap a line to jump.</p> : <p className="player-lyrics-sync-note">Live lyric timing becomes available as soon as line timing is added.</p>}
  </section>;
}

function splitLyricWords(text: string) {
  return text.trim() ? text.trim().split(/\s+/u) : [];
}

function renderWordTokens(text: string, getState: (wordIndex: number) => "completed" | "spoken" | "active" | "upcoming") {
  let wordIndex = 0;
  return text.split(/(\s+)/u).map((part, partIndex) => {
    if (/^\s+$/u.test(part)) return <Fragment key={`space-${partIndex}`}>{part}</Fragment>;
    const state = getState(wordIndex);
    wordIndex += 1;
    return <span className="player-lyric-word" data-word-state={state} key={`word-${partIndex}`}>{part}</span>;
  });
}

function formatLyricTime(milliseconds: number) {
  const seconds = Math.floor(milliseconds / 1_000);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}
