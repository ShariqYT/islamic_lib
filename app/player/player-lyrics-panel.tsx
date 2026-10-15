"use client";

import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import { Captions, LoaderCircle, X } from "lucide-react";
import { buildWordStartTimes, getCurrentWordIndex } from "@/lib/lyrics/word-timing";
import { SelectField } from "@/app/ui/select";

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
}: {
  slug: string;
  positionSeconds: number;
  onSeek: (seconds: number) => void;
  onClose: () => void;
}) {
  const [lyrics, setLyrics] = useState<Lyrics | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [retryKey, setRetryKey] = useState(0);
  const [selectedLanguage, setSelectedLanguage] = useState("original");
  const lineRefs = useRef(new Map<number, HTMLButtonElement>());

  useEffect(() => {
    const controller = new AbortController();
    fetch(`/api/catalog/tracks/${encodeURIComponent(slug)}/lyrics`, { signal: controller.signal })
      .then(async (response) => {
        const result = await response.json() as { lyrics?: Lyrics | null; error?: string };
        if (!response.ok) throw new Error(result.error ?? "Could not load lyrics.");
        setLyrics(result.lyrics ?? null);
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
  const activeLine = activeIndex >= 0 ? lyrics?.lines[activeIndex] : undefined;
  const activeText = activeLine
    ? showingTranslation ? activeLine.translation || "Translation unavailable for this line." : activeLine.text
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
    explicitStartMs: showingTranslation ? activeLine.translationWordStartMs : activeLine.wordStartMs,
  }) : [];
  const activeWordIndex = getCurrentWordIndex(activeWordStartMs, positionSeconds * 1_000);

  useEffect(() => {
    if (activeIndex < 0) return;
    lineRefs.current.get(activeIndex)?.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth", block: "center" });
  }, [activeIndex]);

  return <section className="player-lyrics" aria-label="Lyrics" aria-busy={loading}>
    <header className="player-lyrics-heading">
      <h2><Captions size={18} aria-hidden="true" /> Lyrics</h2>
      <div className="player-lyrics-tools">
        {hasTranslation ? (
          <SelectField
            id="player-lyrics-language"
            aria-label="Lyrics language"
            size="sm"
            className="player-lyrics-language"
            value={selectedLanguage}
            onValueChange={setSelectedLanguage}
            options={[
              { value: "original", label: `Original${lyrics?.language ? ` · ${lyrics.language}` : ""}` },
              { value: "translation", label: translationLabel },
            ]}
          />
        ) : null}
        <button type="button" onClick={onClose} aria-label="Close lyrics"><X size={17} aria-hidden="true" /></button>
      </div>
    </header>
    <div className="player-lyrics-content" aria-live="polite">
      {loading ? <div className="player-lyrics-loading"><LoaderCircle className="is-spinning" size={18} aria-hidden="true" /> Loading lyrics</div>
        : error ? <div className="player-lyrics-empty" role="status"><p>{error}</p><button className="button button-outline" type="button" onClick={() => { setLoading(true); setError(""); setRetryKey((key) => key + 1); }}>Retry lyrics</button></div>
          : !lyrics || (!lyrics.lines.length && !lyrics.unsyncedText && !lyrics.unsyncedTranslation)
            ? <p className="player-lyrics-empty">Lyrics have not been added for this recording.</p>
            : <>
              {lyrics.lines.length > 0 && <ol className="player-lyrics-lines" aria-label="Synchronized lyrics">
                {lyrics.lines.map((line, index) => {
                  const lineText = showingTranslation ? line.translation || "Translation unavailable for this line." : line.text;
                  return <li key={`${line.startMs}-${index}`} className={activeIndex === index ? "lyric-active" : undefined} aria-current={activeIndex === index ? "time" : undefined}>
                  <button ref={(element) => { if (element) lineRefs.current.set(index, element); else lineRefs.current.delete(index); }} type="button" onClick={() => onSeek(line.startMs / 1_000)} aria-label={`Seek to ${formatLyricTime(line.startMs)}: ${lineText}`}>
                    <span className="player-lyric-time">{formatLyricTime(line.startMs)}</span>
                    <span className="player-lyric-copy">
                      <span className="player-lyric-words" dir="auto">{renderWordTokens(lineText, (wordIndex) => index < activeIndex
                        ? "completed"
                        : index > activeIndex
                          ? "upcoming"
                          : wordIndex < activeWordIndex
                            ? "spoken"
                            : wordIndex === activeWordIndex ? "active" : "upcoming")}</span>
                      {!showingTranslation && line.transliteration && <small>{line.transliteration}</small>}
                    </span>
                  </button>
                </li>})}
              </ol>}
              {!showingTranslation && lyrics.unsyncedText && <p className="player-lyrics-unsynced">{lyrics.unsyncedText}</p>}
              {showingTranslation && lyrics.unsyncedTranslation && <p className="player-lyrics-unsynced">{lyrics.unsyncedTranslation}</p>}
            </>}
    </div>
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
