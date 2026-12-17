export function parseLyricEditorLines(value: string) {
  const lineTimestamp = /^\s*\[(\d{1,3}):([0-5]\d)(?:\.(\d{1,3}))?\]\s*/u;
  const anyLineTimestamp = /\[\d{1,3}:[0-5]\d(?:\.\d{1,3})?\]/gu;
  const wordTimestamp = /<\d{1,3}:[0-5]\d(?:\.\d{1,3})?>/gu;
  return value.split(/\r?\n/u).flatMap((rawLine) => {
    const tag = rawLine.match(lineTimestamp);
    const text = rawLine.replace(anyLineTimestamp, "").replace(wordTimestamp, "").replace(/\s+/gu, " ").trim();
    if (!text) return [];
    const startMs = tag
      ? (Number(tag[1]) * 60 + Number(tag[2])) * 1_000 + Number((tag[3] ?? "0").padEnd(3, "0"))
      : undefined;
    return [{ text, startMs }];
  });
}

export function serializeLyricsWithLineTimes(value: string, manualLineTimes: Array<number | undefined>) {
  const leadingTimestamp = /^\s*\[\d{1,3}:[0-5]\d(?:\.\d{1,3})?\]\s*/u;
  let lyricIndex = 0;
  return value.split(/\r?\n/u).map((rawLine) => {
    if (!rawLine.trim()) return rawLine;
    const existingTag = rawLine.match(/^\s*\[(\d{1,3}):([0-5]\d)(?:\.(\d{1,3}))?\]/u);
    const existingMs = existingTag
      ? (Number(existingTag[1]) * 60 + Number(existingTag[2])) * 1_000 + Number((existingTag[3] ?? "0").padEnd(3, "0"))
      : undefined;
    const startMs = manualLineTimes[lyricIndex] ?? existingMs;
    lyricIndex += 1;
    if (startMs === undefined) return rawLine;
    const text = rawLine.replace(leadingTimestamp, "").trim();
    return `[${formatLrcTimestamp(startMs)}] ${text}`;
  }).join("\n");
}

function formatLrcTimestamp(milliseconds: number) {
  const seconds = Math.floor(milliseconds / 1_000);
  const centiseconds = Math.floor((milliseconds % 1_000) / 10);
  return `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}.${String(centiseconds).padStart(2, "0")}`;
}

export type LyricWordTimes = Array<Array<number | null | undefined>>;

/** Resume at the first uncaptured word after reopening the timing editor. */
export function nextUncapturedLyricWord(value: string, times: LyricWordTimes) {
  const lines = parseLyricEditorLines(value);
  for (let line = 0; line < lines.length; line += 1) {
    const words = lines[line].text.split(/\s+/u);
    for (let word = 0; word < words.length; word += 1) {
      if (typeof times[line]?.[word] !== "number") return { line, word };
    }
  }
  return { line: 0, word: 0 };
}

export type LyricWordCapture = { text: string; line: number; word: number; time: number; previous: number | null | undefined };

/** Undo only the capture that is still present; never overwrite newer edits. */
export function undoLyricWordCapture(times: LyricWordTimes, capture: LyricWordCapture, lyricsText: string): LyricWordTimes | null {
  if (capture.text !== lyricsText || times[capture.line]?.[capture.word] !== capture.time) return null;
  const updated = times.slice();
  updated[capture.line] = times[capture.line].slice();
  updated[capture.line][capture.word] = capture.previous;
  return updated;
}

export function lyricWordCaptureProgress(lines: Array<{ text: string }>, times: LyricWordTimes) {
  let total = 0;
  let captured = 0;
  for (const [lineIndex, line] of lines.entries()) {
    const words = line.text.trim().split(/\s+/u).filter(Boolean);
    total += words.length;
    captured += words.filter((_, wordIndex) => typeof times[lineIndex]?.[wordIndex] === "number").length;
  }
  return { total, captured };
}

/** Clear one manual cue without changing any of the surrounding captures. */
export function clearLyricWordTime(times: LyricWordTimes, lineIndex: number, wordIndex: number): LyricWordTimes {
  if (typeof times[lineIndex]?.[wordIndex] !== "number") return times;
  const updated = times.slice();
  updated[lineIndex] = times[lineIndex].slice();
  updated[lineIndex][wordIndex] = undefined;
  return updated;
}

/** Manual cues are emitted only for complete lines so partial work is never mistaken for exact timing. */
export function incompleteWordTiming(value: string, times: LyricWordTimes) {
  return parseLyricEditorLines(value).some((line, i) => {
    const cues = times[i] ?? [];
    return cues.some((time) => typeof time === "number") && line.text.split(/\s+/u).some((_, j) => typeof cues[j] !== "number");
  });
}

export function serializeLyricsWithWordTimes(value: string, lineTimes: Array<number | undefined>, wordTimes: LyricWordTimes) {
  const withLines = serializeLyricsWithLineTimes(value, lineTimes);
  let index = 0;
  return withLines.split(/\r?\n/u).map((rawLine) => {
    if (!parseLyricEditorLines(rawLine).length) return rawLine;
    const cues = wordTimes[index++] ?? [];
    const text = parseLyricEditorLines(rawLine)[0].text;
    const words = text.split(/\s+/u);
    if (!words.every((_, i) => typeof cues[i] === "number")) return rawLine;
    return `[${formatLrcTimestamp(cues[0] as number)}]` + words.map((word, i) => `<${formatLrcTimestamp(cues[i] as number)}>${word}`).join(" ");
  }).join("\n");
}

/** Reject contradictory cues, including previously entered line and word timestamps. */
export function wordTimingError(value: string, lineTimes: Array<number | undefined>, wordTimes: LyricWordTimes) {
  if (!lineTimes.some((time) => typeof time === "number") && !wordTimes.some((line) => line?.some((time) => typeof time === "number"))) return "";
  if (incompleteWordTiming(value, wordTimes)) return "Finish capturing every word in the started line, or clear its captures before submitting.";
  return lyricTimestampOrderError(value, lineTimes, wordTimes);
}

export function lyricTimestampOrderError(value: string, lineTimes: Array<number | undefined>, wordTimes: LyricWordTimes) {
  const serialized = serializeLyricsWithWordTimes(value, lineTimes, wordTimes);
  let previous = 0;
  for (const raw of serialized.split(/\r?\n/u)) {
    if (!parseLyricEditorLines(raw).length) continue;
    const tags = [...raw.matchAll(/(?:\[|<)(\d{1,3}):([0-5]\d)(?:\.(\d{1,3}))?(?:\]|>)/gu)];
    for (const tag of tags) {
      const time = (Number(tag[1]) * 60 + Number(tag[2])) * 1000 + Number((tag[3] ?? "0").padEnd(3, "0"));
      if (time < previous) return "Lyric timestamps must be in playback order. Recapture the out-of-order words or clear their captures.";
      previous = time;
    }
  }
  return "";
}
