"use client";

import { Fragment, useEffect, useMemo, useState } from "react";
import { parseSubmissionLyrics } from "@/lib/lyrics/parse-submission";
import { serializeLyricsWithWordTimes } from "@/lib/lyrics/editor";
import { buildWordStartTimes, getCurrentWordIndex } from "@/lib/lyrics/word-timing";

/** Uses the same parsed and estimated word cues as the published player. */
export function LyricLivePreview({ lyricsText, manualLineTimes, manualWordTimes = [], durationSeconds, currentTimeSeconds, getCurrentTime }: {
  lyricsText: string;
  manualLineTimes: Array<number | undefined>;
  manualWordTimes?: import("@/lib/lyrics/editor").LyricWordTimes;
  durationSeconds: number;
  currentTimeSeconds: number;
  getCurrentTime?: () => number;
}) {
  // Native timeupdate events can be hundreds of milliseconds apart. Sampling
  // the media clock keeps the preview closer to the captured word boundaries.
  const [sampledTime, setSampledTime] = useState(currentTimeSeconds);
  useEffect(() => {
    if (!getCurrentTime) return;
    const timer = window.setInterval(() => setSampledTime(getCurrentTime()), 50);
    return () => window.clearInterval(timer);
  }, [getCurrentTime]);
  const position = getCurrentTime ? sampledTime : currentTimeSeconds;
  const lines = useMemo(() => parseSubmissionLyrics(serializeLyricsWithWordTimes(lyricsText, manualLineTimes, manualWordTimes), undefined, durationSeconds).lines, [lyricsText, manualLineTimes, manualWordTimes, durationSeconds]);
  let activeIndex = -1;
  for (let i = 0; i < lines.length; i++) {
    if (lines[i].startMs <= position * 1000) activeIndex = i;
    else break;
  }
  const line = lines[activeIndex];
  const words = line?.text.trim().split(/\s+/u) ?? [];
  const starts = line ? buildWordStartTimes({
    startMs: line.startMs,
    endMs: lines[activeIndex + 1]?.startMs,
    previousDurationMs: activeIndex > 0 ? line.startMs - lines[activeIndex - 1].startMs : undefined,
    wordCount: words.length,
    explicitStartMs: line.wordStartMs,
  }) : [];
  const activeWord = getCurrentWordIndex(starts, position * 1000);
  let wordIndex = 0;
  return <section className="upload-live-lyrics" aria-label="Live word-by-word lyrics preview">
    <div className="upload-live-lyrics-heading"><strong>Live lyrics preview</strong><span>Original lyrics · word-by-word</span></div>
    {durationSeconds <= 0 ? <p className="upload-live-lyrics-wait">Waiting for audio duration. If this format cannot be previewed, try a supported browser or audio format.</p>
      : !line ? <p className="upload-live-lyrics-wait">Play the audio to reach the first lyric line.</p>
        : <p className="upload-live-lyrics-line" dir="auto">{line.text.trim().split(/(\s+)/u).map((part, index) => {
          if (/^\s+$/u.test(part)) return <Fragment key={`space-${index}`}>{part}</Fragment>;
          const current = wordIndex++;
          const state = current < activeWord ? "spoken" : current === activeWord ? "active" : "upcoming";
          return <span key={`word-${index}`} className="upload-live-lyrics-word" data-word-state={state}>{part}</span>;
        })}</p>}
    <p className="upload-live-lyrics-note">Word timing is estimated unless word timestamps are provided. Captured words are used when their entire line is complete.</p>
  </section>;
}
