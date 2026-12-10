"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Clock3, RotateCcw } from "lucide-react";
import { estimateLyricTimeline } from "@/lib/lyrics/auto-timing";
import { parseLyricEditorLines } from "@/lib/lyrics/editor";
import { LyricLivePreview } from "@/app/ui/lyric-live-preview";

export function LyricTimingTools({
  lyricsText,
  manualLineTimes,
  durationSeconds,
  currentTimeSeconds,
  onSetManualLineTimes,
  onSeek,
  readOnly = false,
}: {
  lyricsText: string;
  manualLineTimes: Array<number | undefined>;
  durationSeconds: number;
  currentTimeSeconds: number;
  onSetManualLineTimes: (times: Array<number | undefined>) => void;
  onSeek: (seconds: number) => void;
  readOnly?: boolean;
}) {
  const [selectedLineIndex, setSelectedLineIndex] = useState(0);
  const listRef = useRef<HTMLOListElement>(null);
  const userScrolledAt = useRef(0);
  const lines = useMemo(() => parseLyricEditorLines(lyricsText), [lyricsText]);
  const estimates = useMemo(() => estimateLyricTimeline(lines.map((line) => ({ text: line.text, startMs: line.startMs })), durationSeconds * 1_000), [durationSeconds, lines]);
  const selectedIndex = Math.min(selectedLineIndex, lines.length - 1);
  const selectedLine = lines[selectedIndex];
  let activeLineIndex = -1;
  for (let index = 0; index < lines.length; index += 1) {
    const lineTime = manualLineTimes[index] ?? lines[index].startMs ?? estimates[index]?.startMs;
    if (lineTime !== undefined && lineTime <= currentTimeSeconds * 1_000) activeLineIndex = index;
    else break;
  }
  // Follow playback only inside the list. Give a user who scrolls manually time to inspect lines.
  useEffect(() => {
    const list = listRef.current;
    const active = list?.querySelector<HTMLElement>('[aria-current="time"]');
    if (!list || !active || Date.now() - userScrolledAt.current < 4000) return;
    const bounds = list.getBoundingClientRect();
    const line = active.getBoundingClientRect();
    if (line.top < bounds.top) list.scrollTop += line.top - bounds.top;
    else if (line.bottom > bounds.bottom) list.scrollTop += line.bottom - bounds.bottom;
  }, [activeLineIndex]);

  if (!lines.length) return null;

  const stampCurrentLine = () => {
    if (!selectedLine || durationSeconds <= 0) return;
    const updated = [...manualLineTimes];
    updated[selectedIndex] = Math.round(currentTimeSeconds * 1_000);
    onSetManualLineTimes(updated);
    const nextIndex = lines.findIndex((line, index) => index > selectedIndex
      && manualLineTimes[index] === undefined
      && line.startMs === undefined);
    if (nextIndex >= 0) setSelectedLineIndex(nextIndex);
  };

  return <section className="upload-lyric-timing" aria-label="Optional lyric timing editor">
    <LyricLivePreview lyricsText={lyricsText} manualLineTimes={manualLineTimes} durationSeconds={durationSeconds} currentTimeSeconds={currentTimeSeconds} />
    <div className="upload-lyric-timing-heading">
      <div><strong>Live lyric timing</strong><span>{durationSeconds > 0 ? "Automatic estimates are ready. For a closer match, capture only the line starts." : "Waiting for the recording duration before estimating line times."}</span></div>
      {manualLineTimes.some((time) => time !== undefined) && <button className="upload-lyric-reset" type="button" disabled={readOnly} onClick={() => onSetManualLineTimes([])}><RotateCcw size={13} aria-hidden="true" /> Use estimates</button>}
    </div>
    <div className="upload-lyric-capture">
      <button className="upload-lyric-capture-button" type="button" onClick={stampCurrentLine} disabled={readOnly || !selectedLine || durationSeconds <= 0} title="Capture this line's start at the current preview time. Press Enter repeatedly while audio plays.">
        <Clock3 size={16} aria-hidden="true" /> Capture current time for line {selectedIndex + 1}
      </button>
      <span>{formatLyricClock(currentTimeSeconds)} / {formatLyricClock(durationSeconds)} · press Enter repeatedly while listening</span>
    </div>
    <ol ref={listRef} className="upload-lyric-timing-list" aria-label="Lyric lines and timing" tabIndex={0} onWheel={() => { userScrolledAt.current = Date.now(); }} onTouchMove={() => { userScrolledAt.current = Date.now(); }} onPointerDown={() => { userScrolledAt.current = Date.now(); }} onKeyDown={(event) => { if (["ArrowDown", "ArrowUp", "PageDown", "PageUp", "Home", "End", " "].includes(event.key)) userScrolledAt.current = Date.now(); }}>
      {lines.map((line, index) => {
        const manuallyCaptured = manualLineTimes[index] !== undefined;
        const timeMs = manualLineTimes[index] ?? line.startMs ?? estimates[index]?.startMs;
        const source = manuallyCaptured ? "Manual" : line.startMs !== undefined ? "Entered" : "Auto estimate";
        const classes = [index === selectedIndex ? "is-selected" : "", index === activeLineIndex ? "is-current" : ""].filter(Boolean).join(" ");
        return <li key={`${index}-${line.text}`} className={classes || undefined} aria-current={index === activeLineIndex ? "time" : undefined}>
          <button type="button" onClick={() => { setSelectedLineIndex(index); if (timeMs !== undefined) onSeek(timeMs / 1_000); }} aria-label={`Select line ${index + 1}: ${line.text}`}>
            <span className="upload-lyric-time">{timeMs === undefined ? "--:--" : formatLyricClock(timeMs / 1_000)}</span>
            <span className="upload-lyric-line-text" dir="auto">{line.text}</span>
            <small>{source}</small>
          </button>
        </li>;
      })}
    </ol>
    <p className="upload-lyric-timing-footnote">One click per line; word glow is paced automatically between lines. Estimates use the text and track length, not speech recognition.</p>
  </section>;
}


function formatLyricClock(seconds: number) {
  const boundedSeconds = Math.max(0, seconds || 0);
  const wholeSeconds = Math.floor(boundedSeconds);
  const centiseconds = Math.floor((boundedSeconds - wholeSeconds) * 100);
  return `${Math.floor(wholeSeconds / 60)}:${String(wholeSeconds % 60).padStart(2, "0")}.${String(centiseconds).padStart(2, "0")}`;
}
