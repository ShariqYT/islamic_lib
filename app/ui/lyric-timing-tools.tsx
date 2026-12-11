"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Clock3, RotateCcw } from "lucide-react";
import { parseLyricEditorLines, incompleteWordTiming, clearLyricWordTime, lyricWordCaptureProgress, nextUncapturedLyricWord, undoLyricWordCapture, type LyricWordCapture, type LyricWordTimes } from "@/lib/lyrics/editor";
import { LyricLineTiming } from "@/app/ui/lyric-line-timing";
import { LyricLivePreview } from "@/app/ui/lyric-live-preview";
import { confirmAction } from "@/app/ui/confirm-dialog";

export function LyricTimingTools({ lyricsText, translationText = "", manualLineTimes, manualWordTimes = [], durationSeconds, currentTimeSeconds, getCurrentTime, onSetPlaybackRate, onSetManualLineTimes, onSetManualWordTimes, onSeek, readOnly = false }: {
  lyricsText: string;
  translationText?: string;
  manualLineTimes: Array<number | undefined>;
  manualWordTimes?: LyricWordTimes;
  durationSeconds: number;
  currentTimeSeconds: number;
  getCurrentTime?: () => number;
  onSetPlaybackRate?: (rate: number) => void;
  onSetManualLineTimes: (times: Array<number | undefined>) => void;
  onSetManualWordTimes?: (times: LyricWordTimes) => void;
  onSeek: (seconds: number) => void;
  readOnly?: boolean;
}) {
  const [mode, setMode] = useState<"line" | "word">("line");
  const [selection, setSelection] = useState(() => nextUncapturedLyricWord(lyricsText, manualWordTimes));
  const [error, setError] = useState("");
  const [playbackRate, setPlaybackRate] = useState(1);
  const [lastCapture, setLastCapture] = useState<LyricWordCapture | null>(null);
  const listRef = useRef<HTMLOListElement>(null);
  useEffect(() => {
    const list = listRef.current;
    const selected = list?.querySelector<HTMLElement>("button.is-selected");
    if (!list || !selected) return;
    const bounds = list.getBoundingClientRect();
    const item = selected.getBoundingClientRect();
    if (item.top < bounds.top) list.scrollTop += item.top - bounds.top;
    else if (item.bottom > bounds.bottom) list.scrollTop += item.bottom - bounds.bottom;
  }, [selection]);
  const lines = useMemo(() => parseLyricEditorLines(lyricsText), [lyricsText]);
  const words = lines.map((line) => line.text.split(/\s+/u));
  if (!lines.length) return null;
  const lineIndex = Math.min(selection.line, lines.length - 1);
  const wordIndex = Math.min(selection.word, words[lineIndex].length - 1);
  const currentWord = words[lineIndex][wordIndex];
  const capture = () => {
    if (readOnly || !onSetManualWordTimes || durationSeconds <= 0) return;
    const now = Math.max(0, Math.round((getCurrentTime?.() ?? currentTimeSeconds) * 1000));
    const flat = words.flatMap((line, i) => line.map((_, j) => ({ i, j, time: manualWordTimes[i]?.[j] })));
    const index = flat.findIndex((entry) => entry.i === lineIndex && entry.j === wordIndex);
    const previous = flat.slice(0, index).findLast((entry) => typeof entry.time === "number")?.time;
    const next = flat.slice(index + 1).find((entry) => typeof entry.time === "number")?.time;
    if ((typeof previous === "number" && now < previous) || (typeof next === "number" && now > next)) {
      setError("This time is out of order. Seek between the surrounding captured words and try again.");
      return;
    }
    setError("");
    const updated = manualWordTimes.map((line) => [...line]);
    updated[lineIndex] = [...(updated[lineIndex] ?? [])];
    updated[lineIndex][wordIndex] = now;
    onSetManualWordTimes(updated);
    setLastCapture({ text: lyricsText, line: lineIndex, word: wordIndex, time: now, previous: manualWordTimes[lineIndex]?.[wordIndex] });
    const nextWord = flat.slice(index + 1).find((entry) => typeof entry.time !== "number")
      ?? flat.slice(0, index).find((entry) => typeof entry.time !== "number");
    if (nextWord) setSelection({ line: nextWord.i, word: nextWord.j });
  };
  const clearLine = (i: number) => {
    const updated = manualWordTimes.map((line) => [...line]);
    updated[i] = [];
    onSetManualWordTimes?.(updated);
    setError("");
  };
  const undoAvailable = lastCapture !== null && lastCapture.text === lyricsText && manualWordTimes[lastCapture.line]?.[lastCapture.word] === lastCapture.time;
  const undoCapture = () => {
    if (!undoAvailable || !lastCapture || !onSetManualWordTimes) return;
    const updated = undoLyricWordCapture(manualWordTimes, lastCapture, lyricsText);
    if (!updated) return;
    onSetManualWordTimes(updated);
    setSelection({ line: lastCapture.line, word: lastCapture.word });
    setLastCapture(null);
    setError("");
  };
  const progress = lyricWordCaptureProgress(lines, manualWordTimes);
  const anyCaptured = manualWordTimes.some((line) => line?.some((time) => typeof time === "number"));
  return <section className="upload-lyric-timing" aria-label="Optional lyric timing editor">
    <LyricLivePreview lyricsText={lyricsText} translationText={translationText} manualLineTimes={manualLineTimes} manualWordTimes={manualWordTimes} getCurrentTime={getCurrentTime} durationSeconds={durationSeconds} currentTimeSeconds={currentTimeSeconds} />
    {incompleteWordTiming(lyricsText, manualWordTimes) && mode === "line" && <p className="upload-lyric-timing-footnote" role="status">Some word captures are incomplete. Finish or clear those lines in Word by word mode before submitting.</p>}
    <div className="upload-timing-mode" aria-label="Timing method"><span>Timing method</span><button type="button" aria-pressed={mode === "line"} onClick={() => setMode("line")}>Line by line · faster</button><button type="button" aria-pressed={mode === "word"} onClick={() => setMode("word")}>Word by word</button></div>
    {mode === "line" ? <LyricLineTiming lyricsText={lyricsText} translationText={translationText} lineTimes={manualLineTimes} wordTimes={manualWordTimes} durationSeconds={durationSeconds} currentTimeSeconds={currentTimeSeconds} getCurrentTime={getCurrentTime} onSetLineTimes={onSetManualLineTimes} onSetPlaybackRate={onSetPlaybackRate} onSeek={onSeek} readOnly={readOnly} /> : <>
    <div className="upload-lyric-timing-heading"><div><strong>Capture word timing</strong><span>Play the audio and press the capture button as each word begins. Select a captured word to redo or clear it.</span></div>
      {(anyCaptured || manualLineTimes.some((t) => t !== undefined)) && <button type="button" className="upload-lyric-reset" disabled={readOnly} onClick={async () => { if (!await confirmAction({ title: "Clear all captured timings?", description: "This cannot be undone. Pasted timestamps will not be changed.", confirmLabel: "Clear captures", tone: "warning" })) return; onSetManualWordTimes?.([]); onSetManualLineTimes([]); setLastCapture(null); setSelection({ line: 0, word: 0 }); setError(""); }}><RotateCcw size={13} aria-hidden="true" /> Clear captures</button>}</div>
    <div className="upload-word-progress"><span><strong>{progress.captured} / {progress.total}</strong> words captured manually</span><progress value={progress.captured} max={progress.total} aria-label="Words captured manually" /></div>
    <div className="upload-word-helpers"><button type="button" onClick={() => onSeek(Math.max(0, (getCurrentTime?.() ?? currentTimeSeconds) - 3))} disabled={durationSeconds <= 0}>Rewind 3 seconds</button><button type="button" onClick={undoCapture} disabled={readOnly || !undoAvailable}>Undo last capture</button>{onSetPlaybackRate && <div className="upload-word-speed" aria-label="Playback speed"><span>Speed</span>{[0.5, 0.75, 1].map(rate => <button type="button" key={rate} aria-pressed={playbackRate === rate} onClick={() => { setPlaybackRate(rate); onSetPlaybackRate(rate); }}>{rate}×{rate === 1 ? " Normal" : ""}</button>)}</div>}</div>
    <p className="upload-lyric-timing-footnote">Tip: slow the audio if needed. Playback speed does not change the saved timestamps. Keep the capture button focused and press Enter for each word.</p>
    <div className="upload-lyric-capture"><button className="upload-lyric-capture-button" type="button" onClick={capture} disabled={readOnly || durationSeconds <= 0 || !onSetManualWordTimes} title="Capture this word's start at the current audio time"><Clock3 size={16} aria-hidden="true" /> Capture word {wordIndex + 1} of line {lineIndex + 1}: <b dir="auto">{currentWord}</b></button>
      <span>{formatLyricClock(currentTimeSeconds)} / {formatLyricClock(durationSeconds)} · press Enter repeatedly while listening</span>
      {typeof manualWordTimes[lineIndex]?.[wordIndex] === "number" && <button className="upload-lyric-clear-word" type="button" disabled={readOnly} onClick={() => { onSetManualWordTimes?.(clearLyricWordTime(manualWordTimes, lineIndex, wordIndex)); setError(""); }}>Clear selected word: <b dir="auto">{currentWord}</b></button>}</div>
    {error && <p role="alert" className="upload-lyric-timing-footnote">{error}</p>}
    {incompleteWordTiming(lyricsText, manualWordTimes) && <p role="status" className="upload-lyric-timing-footnote">Finish every word in a started line to use its captures in the preview and submission, or clear that line.</p>}
    <ol ref={listRef} className="upload-word-timing-list" aria-label="Lyric lines and timing" tabIndex={0}>
      {lines.map((line, i) => <li key={`${i}-${line.text}`}><div className="upload-word-line-heading"><strong>Line {i + 1}</strong>{manualWordTimes[i]?.some((time) => typeof time === "number") && <button type="button" disabled={readOnly} onClick={() => clearLine(i)}>Clear line</button>}</div><div className="upload-word-list" dir="auto">
        {words[i].map((word, j) => { const time = manualWordTimes[i]?.[j]; return <button key={`${j}-${word}`} type="button" className={i === lineIndex && j === wordIndex ? "is-selected" : ""} aria-label={`Select line ${i + 1}, word ${j + 1}: ${word}${typeof time === "number" ? `, captured at ${formatLyricClock(time / 1000)}` : ", not captured"}`} onClick={() => { setSelection({ line: i, word: j }); if (typeof time === "number") onSeek(time / 1000); }}><span>{word}</span><small>{typeof time === "number" ? formatLyricClock(time / 1000) : "Not captured"}</small></button>; })}
      </div></li>)}
    </ol>
    <p className="upload-lyric-timing-footnote">Completed lines use your captured word timestamps; other lines use entered timestamps or estimates. Timing depends on when you tap, not speech recognition. Editing lyrics or replacing audio clears captures.</p>
    </>}
  </section>;
}

function formatLyricClock(seconds: number) {
  const bounded = Math.max(0, seconds || 0);
  const whole = Math.floor(bounded);
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, "0")}.${String(Math.floor((bounded - whole) * 100)).padStart(2, "0")}`;
}
