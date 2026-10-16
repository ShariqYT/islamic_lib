/**
 * Turns a speech-to-text transcript with word timestamps (OpenAI-compatible `verbose_json`) into synced
 * lyric lines, and serialises them in the editor's timed-text format:
 *   [m:ss.mmm] <m:ss.mmm>word <m:ss.mmm>word …
 */
export type TranscriptWord = { word: string; start: number; end?: number };
export type TranscriptSegment = { start: number; end?: number; text: string };
export type Transcript = { text?: string; language?: string; duration?: number; words?: TranscriptWord[]; segments?: TranscriptSegment[] };
export type TimedLyricLine = { startMs: number; text: string; wordStartMs?: number[] };

const sentenceEnd = /[.!?…؟۔।]["'”’)\]]*$/u;

function cleanWord(value: string) {
  return value.replace(/\s+/gu, " ").trim();
}

function toMs(seconds: number) {
  return Math.max(0, Math.min(7_200_000, Math.round(seconds * 1_000)));
}

export function transcriptToTimedLines(
  transcript: Transcript,
  options: { maxWordsPerLine?: number; maxLineSeconds?: number; gapSeconds?: number } = {},
): TimedLyricLine[] {
  const maxWords = options.maxWordsPerLine ?? 9;
  const maxSeconds = options.maxLineSeconds ?? 7;
  const gapSeconds = options.gapSeconds ?? 0.9;
  const words = (transcript.words ?? [])
    .map((word) => ({ word: cleanWord(word.word), start: Number(word.start), end: Number(word.end ?? word.start) }))
    .filter((word) => word.word && Number.isFinite(word.start))
    .sort((left, right) => left.start - right.start);
  const segments = (transcript.segments ?? [])
    .map((segment) => ({ start: Number(segment.start), end: Number(segment.end ?? segment.start), text: cleanWord(segment.text) }))
    .filter((segment) => segment.text && Number.isFinite(segment.start))
    .sort((left, right) => left.start - right.start);

  if (words.length) {
    const segmentStarts = segments.map((segment) => segment.start);
    const segmentIndexFor = (time: number) => {
      let index = -1;
      for (let candidate = 0; candidate < segmentStarts.length; candidate += 1) {
        if (segmentStarts[candidate] <= time + 0.05) index = candidate;
        else break;
      }
      return index;
    };
    const lines: Array<typeof words> = [];
    let current: typeof words = [];
    let currentSegment = segmentIndexFor(words[0].start);
    for (const word of words) {
      const previous = current[current.length - 1];
      const segment = segmentIndexFor(word.start);
      const breakLine = previous && (
        (segments.length > 0 && segment !== currentSegment)
        || word.start - previous.end > gapSeconds
        || current.length >= maxWords
        || word.start - current[0].start > maxSeconds
        || (sentenceEnd.test(previous.word) && current.length >= 3)
      );
      if (breakLine) {
        lines.push(current);
        current = [];
      }
      current.push(word);
      currentSegment = segment;
    }
    if (current.length) lines.push(current);
    return lines.map((line) => {
      const wordStartMs: number[] = [];
      for (const word of line) wordStartMs.push(Math.max(toMs(word.start), wordStartMs[wordStartMs.length - 1] ?? 0));
      return { startMs: wordStartMs[0], text: line.map((word) => word.word).join(" "), wordStartMs };
    });
  }

  if (segments.length) return segments.map((segment) => ({ startMs: toMs(segment.start), text: segment.text }));

  const text = cleanWord(transcript.text ?? "");
  if (!text) return [];
  return text.split(/(?<=[.!?…؟۔।])\s+/u).map((sentence) => ({ startMs: 0, text: sentence.trim() })).filter((line) => line.text);
}

function stamp(milliseconds: number) {
  const minutes = Math.floor(milliseconds / 60_000);
  const seconds = Math.floor(milliseconds / 1_000) % 60;
  const fraction = String(Math.floor(milliseconds % 1_000)).padStart(3, "0");
  return `${minutes}:${String(seconds).padStart(2, "0")}.${fraction}`;
}

/** Serialises lines for the lyric editors; lines without timing (startMs 0 and no words) are written plain. */
export function serializeTimedLyrics(lines: TimedLyricLine[]) {
  const hasTiming = lines.some((line) => line.startMs > 0 || line.wordStartMs?.length);
  return lines.map((line) => {
    if (!hasTiming) return line.text;
    const words = line.text.split(/\s+/u);
    const body = line.wordStartMs?.length === words.length
      ? words.map((word, index) => `<${stamp(line.wordStartMs![index])}>${word}`).join(" ")
      : line.text;
    return `[${stamp(line.startMs)}] ${body}`;
  }).join("\n");
}

/** Whisper language hints (ISO 639-1) for the catalog languages; "Other" lets the model detect it. */
export function transcriptionLanguageFor(language?: string | null) {
  const map: Record<string, string> = { Arabic: "ar", Urdu: "ur", Bengali: "bn", English: "en", Malay: "ms", Turkish: "tr", Hindi: "hi" };
  return language ? map[language] : undefined;
}
