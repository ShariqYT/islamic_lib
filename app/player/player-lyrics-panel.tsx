"use client";

import { useContext, useEffect, useMemo, useRef, useState } from "react";
import { Captions, LoaderCircle, X } from "lucide-react";
import { centeredLyricScroll } from "@/lib/player/lyrics-scroll";
import { SelectField } from "@/app/ui/select";
import { PlayerUiContext } from "@/app/player/player-context";
import { usePlaybackFrame } from "@/app/player/use-playback-frame";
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
  const lineRefs = useRef(new Map<number, HTMLButtonElement>());
  const activeLineRef = useRef<HTMLLIElement | null>(null);
  const player = useContext(PlayerUiContext);
  const fallbackAudioRef = useRef<HTMLAudioElement | null>(null);
  const audioRef = player?.audioRef ?? fallbackAudioRef;
  const audioKey = player?.audioKey ?? "";
  const playing = player?.playing ?? false;
  const buffering = player?.buffering ?? false;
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

  const activeLine = lyrics?.lines[activeIndex];
  const nextLineStart = lyrics?.lines[activeIndex + 1]?.startMs;
  usePlaybackFrame(audioRef, audioKey, playing, buffering, (seconds) => {
    if (!activeLine || nextLineStart === undefined || nextLineStart <= activeLine.startMs) return;
    const progress = Math.max(0, Math.min(1, (seconds * 1000 - activeLine.startMs) / (nextLineStart - activeLine.startMs)));
    activeLineRef.current?.style.setProperty("--lyric-progress", `${progress * 100}%`);
  });
  useEffect(() => {
    const seconds = audioRef.current?.currentTime ?? 0;
    const progress = activeLine && nextLineStart !== undefined && nextLineStart > activeLine.startMs
      ? Math.max(0, Math.min(1, (seconds * 1000 - activeLine.startMs) / (nextLineStart - activeLine.startMs))) : 0;
    activeLineRef.current?.style.setProperty("--lyric-progress", `${progress * 100}%`);
  }, [activeLine, nextLineStart, audioRef]);

  useEffect(() => {
    if (audioRef.current) return;
    const progress = activeLine && nextLineStart !== undefined && nextLineStart > activeLine.startMs
      ? Math.max(0, Math.min(1, (positionSeconds * 1000 - activeLine.startMs) / (nextLineStart - activeLine.startMs))) : 0;
    activeLineRef.current?.style.setProperty("--lyric-progress", `${progress * 100}%`);
  }, [activeLine, nextLineStart, audioRef, positionSeconds]);

  const hasTranslation = Boolean(lyrics?.unsyncedTranslation || lyrics?.lines.some((line) => line.translation));
  const translationLabel = lyrics?.translationLanguage || "Translation";
  const showingTranslation = selectedLanguage !== "original";
  const textFor = (line: LyricLine) => showingTranslation ? line.translation || "Translation unavailable for this line." : line.text;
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

  const lyricLang = showingTranslation ? languageTag(lyrics?.translationLanguage) : languageTag(lyrics?.language);
  // Right-to-left lyrics keep their transliteration on the same edge so each pair reads as one line.
  const displayedLanguage = showingTranslation ? lyrics?.translationLanguage : lyrics?.language;
  const lyricsRtl = isRightToLeft(displayedLanguage) || (!displayedLanguage && hasArabicScript(lyrics?.lines[0]?.text));

  return <section className={`player-lyrics${variant === "embedded" ? " player-lyrics-embedded" : ""}`} aria-label="Lyrics" aria-busy={loading}>
    <header className="player-lyrics-heading">
      {variant === "floating" ? <h2><Captions size={18} aria-hidden="true" /> Lyrics</h2> : <span className="player-lyrics-label">{lyrics?.lines.length ? "Live lyrics" : "Lyrics"}{lyrics?.language ? ` · ${lyrics.language}` : ""}</span>}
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
              { value: "original", label: `Original${lyrics?.lines.some(line => line.translation) ? " + translation" : ""}${lyrics?.language ? ` · ${lyrics.language}` : ""}` },
              ...(hasTranslation ? [{ value: "translation", label: translationLabel }] : []),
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
                  const lineText = textFor(line);
                  return <li ref={activeIndex === index ? activeLineRef : undefined} key={`${line.startMs}-${index}`} className={activeIndex === index ? "lyric-active" : index === activeIndex + 1 ? "lyric-next" : index < activeIndex ? "lyric-past" : undefined} aria-current={activeIndex === index ? "time" : undefined}>
                  <button ref={(element) => { if (element) lineRefs.current.set(index, element); else lineRefs.current.delete(index); }} type="button" data-rtl={lyricsRtl || undefined} onClick={() => onSeek(line.startMs / 1_000)} aria-label={`Seek to ${formatLyricTime(line.startMs)}: ${lineText}`}>
                    <span className="player-lyric-time">{formatLyricTime(line.startMs)}</span>
                    <span className="player-lyric-copy">
                      <span className="player-lyric-words" dir="auto" lang={lyricLang}>{lineText}</span>
                      {!showingTranslation && line.translation && <small className="player-lyric-translation" dir="auto" lang={languageTag(lyrics.translationLanguage)}>{line.translation}</small>}
                      {!showingTranslation && line.transliteration && <small dir="ltr" lang={lyricLang ? `${lyricLang}-Latn` : undefined}>{line.transliteration}</small>}
                    </span>
                  </button>
                </li>})}
              </ol>}
              {!showingTranslation && lyrics.unsyncedText && <p className="player-lyrics-unsynced" dir="auto" lang={languageTag(lyrics.language)}>{lyrics.unsyncedText}</p>}
              {showingTranslation && lyrics.unsyncedTranslation && <p className="player-lyrics-unsynced" dir="auto" lang={languageTag(lyrics.translationLanguage)}>{lyrics.unsyncedTranslation}</p>}
            </>}
    </div>
    {lyrics?.lines.length ? <p className="player-lyrics-sync-note">Lyrics and matching translations highlight together by line. Tap a line to jump.</p> : <p className="player-lyrics-sync-note">Live lyric timing becomes available as soon as line timing is added.</p>}
  </section>;
}

function formatLyricTime(milliseconds: number) {
  const seconds = Math.floor(milliseconds / 1_000);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}
