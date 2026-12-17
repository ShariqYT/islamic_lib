"use client";

import { useState } from "react";
import { lyricTimestampOrderError, parseLyricEditorLines, type LyricWordTimes } from "@/lib/lyrics/editor";

export function LyricLineTiming({ lyricsText, translationText, lineTimes, wordTimes, durationSeconds, currentTimeSeconds, getCurrentTime, onSetLineTimes, onSeek, onSetPlaybackRate, readOnly }: {
  lyricsText: string; translationText: string; lineTimes: Array<number | undefined>; wordTimes: LyricWordTimes;
  durationSeconds: number; currentTimeSeconds: number; getCurrentTime?: () => number;
  onSetLineTimes: (times: Array<number | undefined>) => void; onSeek: (seconds: number) => void;
  onSetPlaybackRate?: (rate: number) => void; readOnly: boolean;
}) {
  const lines = parseLyricEditorLines(lyricsText);
  const translation = parseLyricEditorLines(translationText);
  const aligned = translation.length > 0 && translation.length === lines.length;
  const [selected, setSelected] = useState(() => {
    const first = lines.findIndex((line, i) => typeof lineTimes[i] !== "number" && line.startMs === undefined && !wordTimes[i]?.some(time => typeof time === "number"));
    return first < 0 ? 0 : first;
  });
  const [error, setError] = useState("");
  const [rate, setRate] = useState(1);
  const index = Math.min(selected, lines.length - 1);
  if (index < 0) return null;
  const captured = lines.filter((_, i) => typeof lineTimes[i] === "number").length;
  const capture = () => {
    if (readOnly || durationSeconds <= 0) return;
    if (wordTimes[index]?.some(time => typeof time === "number")) {
      setError("This line has captured word times. Clear those word captures in Word timing before setting its line start."); return;
    }
    const rawLine = lyricsText.split(/\r?\n/u).filter(row => parseLyricEditorLines(row).length)[index] ?? "";
    if (/<\d{1,3}:[0-5]\d(?:\.\d{1,3})?>/u.test(rawLine)) {
      setError("This line contains pasted word timestamps. Remove them from the lyric text before replacing its line start."); return;
    }
    const updated = [...lineTimes];
    updated[index] = Math.round(Math.max(0, getCurrentTime?.() ?? currentTimeSeconds) * 1000);
    const orderError = lyricTimestampOrderError(lyricsText, updated, wordTimes);
    if (orderError) { setError(orderError); return; }
    onSetLineTimes(updated);
    setError("");
    const next = lines.findIndex((line, i) => i > index && typeof updated[i] !== "number" && line.startMs === undefined && !wordTimes[i]?.some(time => typeof time === "number"));
    if (next >= 0) setSelected(next);
  };
  return <div className="upload-line-timing">
    <p className="upload-lyric-timing-footnote">Play the recording and tap once as each line begins. Matching translation lines follow the same timing automatically.</p>
    {translation.length > 0 && !aligned && <p className="upload-lyric-timing-footnote" role="status">Translation has {translation.length} lines and lyrics have {lines.length}. Match the line counts to synchronize them.</p>}
    <div className="upload-word-progress"><span><strong>{captured} / {lines.length}</strong> line starts captured manually</span><progress value={captured} max={lines.length} aria-label="Line starts captured manually" /></div>
    <div className="upload-word-helpers"><button type="button" onClick={() => onSeek(Math.max(0, (getCurrentTime?.() ?? currentTimeSeconds) - 3))} disabled={durationSeconds <= 0}>Rewind 3 seconds</button>{onSetPlaybackRate && <div className="upload-word-speed" aria-label="Playback speed"><span>Speed</span>{[0.5, 0.75, 1].map(value => <button type="button" key={value} aria-pressed={rate === value} onClick={() => { setRate(value); onSetPlaybackRate(value); }}>{value}×{value === 1 ? " Normal" : ""}</button>)}</div>}</div>
    <button type="button" className="upload-lyric-capture-button" disabled={readOnly || durationSeconds <= 0} onClick={capture}>Capture line {index + 1}: <b dir="auto">{lines[index].text}</b></button>
    <p className="upload-lyric-timing-footnote">Keep the button focused and press Enter at each line start. Select a line below to redo it.</p>
    {error && <p role="alert" className="upload-lyric-timing-footnote">{error}</p>}
    <ol className="upload-line-list" aria-label="Lyrics and matching translation lines" tabIndex={0}>{lines.map((line, i) => {
      const hasWordCaptures = wordTimes[i]?.some(value => typeof value === "number");
      const time = wordTimes[i]?.[0] ?? lineTimes[i] ?? line.startMs;
      return <li key={`${i}-${line.text}`} className={i === index ? "is-selected" : undefined}><button type="button" onClick={() => { setSelected(i); setError(""); if (time !== undefined && time !== null) onSeek(time / 1000); }}><span className="upload-lyric-time">{time === undefined || time === null ? "Not captured" : formatTime(time)}{hasWordCaptures && <small>Word timing</small>}</span><span dir="auto">{line.text}{aligned && <small dir="auto">{translation[i].text}</small>}</span></button>{typeof lineTimes[i] === "number" && <button type="button" disabled={readOnly} onClick={() => { const updated = [...lineTimes]; updated[i] = undefined; onSetLineTimes(updated); setSelected(i); setError(""); }} aria-label={`Clear captured time for line ${i + 1}`}>Clear</button>}</li>;
    })}</ol>
    <p className="upload-lyric-timing-footnote">Line timing is saved with the lyrics. Any line without a captured or entered timestamp is estimated from the recording duration.</p>
  </div>;
}
function formatTime(ms: number) { const seconds = Math.floor(ms / 1000); return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}.${String(Math.floor(ms % 1000 / 10)).padStart(2, "0")}`; }
