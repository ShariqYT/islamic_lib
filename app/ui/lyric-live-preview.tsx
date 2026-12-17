"use client";

import { useEffect, useMemo, useState } from "react";
import { parseSubmissionLyrics } from "@/lib/lyrics/parse-submission";
import { serializeLyricsWithWordTimes, type LyricWordTimes } from "@/lib/lyrics/editor";

/** Preview the same synchronized original and translated line as the player. */
export function LyricLivePreview({ lyricsText, translationText = "", manualLineTimes, manualWordTimes = [], durationSeconds, currentTimeSeconds, getCurrentTime }: {
  lyricsText: string; translationText?: string; manualLineTimes: Array<number | undefined>; manualWordTimes?: LyricWordTimes;
  durationSeconds: number; currentTimeSeconds: number; getCurrentTime?: () => number;
}) {
  const [sampledTime, setSampledTime] = useState(currentTimeSeconds);
  useEffect(() => {
    if (!getCurrentTime) return;
    const timer = window.setInterval(() => setSampledTime(getCurrentTime()), 50);
    return () => window.clearInterval(timer);
  }, [getCurrentTime]);
  const position = getCurrentTime ? sampledTime : currentTimeSeconds;
  const result = useMemo(() => parseSubmissionLyrics(serializeLyricsWithWordTimes(lyricsText, manualLineTimes, manualWordTimes), translationText, durationSeconds), [lyricsText, translationText, manualLineTimes, manualWordTimes, durationSeconds]);
  let activeIndex = -1;
  for (let i = 0; i < result.lines.length; i++) {
    if (result.lines[i].startMs <= position * 1000) activeIndex = i;
    else break;
  }
  const line = result.lines[activeIndex];
  return <section className="upload-live-lyrics" aria-label="Live line-by-line lyrics preview">
    <div className="upload-live-lyrics-heading"><strong>Live lyrics preview</strong><span>Line by line</span></div>
    {durationSeconds <= 0 ? <p className="upload-live-lyrics-wait">Waiting for audio duration. If this format cannot be previewed, try a supported browser or audio format.</p>
      : !line ? <p className="upload-live-lyrics-wait">Play the audio to reach the first lyric line.</p>
        : <div className="upload-live-lyrics-active" aria-label="Current lyric line"><p className="upload-live-lyrics-line" dir="auto">{line.text}</p>{line.translation && <p className="upload-live-lyrics-translation" dir="auto">{line.translation}</p>}</div>}
    {result.unsyncedTranslation && <p className="upload-live-lyrics-note">Translation is not synchronized. Use one matching translation line per lyric line.</p>}
    <p className="upload-live-lyrics-note">Line timing is estimated unless timestamps are provided. Capture line starts to match the recording.</p>
  </section>;
}
