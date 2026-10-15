import { estimateLyricTimeline, type LyricTimingLine } from "@/lib/lyrics/auto-timing";

type TimedLine = { startMs: number; text: string; wordStartMs?: number[]; translation?: string; translationWordStartMs?: number[] };

type ParsedLine = { startMs?: number; text: string; wordStartMs?: number[] };
type ParsedLines = { items: ParsedLine[]; timed: Array<{ startMs: number; text: string; wordStartMs?: number[] }>; plain: string[] };

function parseLines(value?: string): ParsedLines {
  const items: ParsedLines["items"] = [];
  const timed: ParsedLines["timed"] = [];
  const plain: string[] = [];
  const timestamp = /\[(\d{1,3}):([0-5]\d)(?:\.(\d{1,3}))?\]/g;
  const wordTimestamp = /<(\d{1,3}):([0-5]\d)(?:\.(\d{1,3}))?>/g;

  for (const rawLine of (value ?? "").split(/\r?\n/)) {
    const matches = [...rawLine.matchAll(timestamp)];
    const lineBody = rawLine.replace(timestamp, "").trim();
    const wordMatches = [...lineBody.matchAll(wordTimestamp)];
    const text = lineBody.replace(wordTimestamp, "").replace(/\s+/gu, " ").trim();
    if (!text) continue;
    if (!matches.length) {
      plain.push(text);
      items.push({ text });
      continue;
    }
    const words = text.split(/\s+/u);
    const candidateWordStartMs = wordMatches.length === words.length
      ? wordMatches.map(toMilliseconds)
      : undefined;
    for (const match of matches) {
      const startMs = toMilliseconds(match);
      if (startMs <= 7_200_000) {
        const wordStartMs = candidateWordStartMs?.every((time, index) => time >= startMs
          && time <= 7_200_000
          && (index === 0 || time >= candidateWordStartMs[index - 1]))
          ? candidateWordStartMs
          : undefined;
        const item = { startMs, text, ...(wordStartMs ? { wordStartMs } : {}) };
        timed.push(item);
        items.push(item);
      }
    }
  }

  timed.sort((left, right) => left.startMs - right.startMs);
  return { items, timed, plain };
}

export function parseSubmissionLyrics(lyrics?: string, translation?: string, durationSeconds?: number) {
  const original = parseLines(lyrics);
  const translated = parseLines(translation);
  const durationMs = durationSeconds && Number.isFinite(durationSeconds) ? durationSeconds * 1_000 : 0;
  const timedOriginal: LyricTimingLine[] = durationMs > 0
    ? estimateLyricTimeline(original.items, durationMs)
    : original.items.filter((line): line is LyricTimingLine & { startMs: number } => line.startMs !== undefined);
  const lines: TimedLine[] = timedOriginal.map(({ startMs = 0, text, wordStartMs }) => ({ startMs, text, wordStartMs }));
  let unsyncedTranslation = translation?.trim() || undefined;

  if (lines.length && translated.timed.length === lines.length) {
    const exactMatches = new Map(translated.timed.map((line) => [line.startMs, line]));
    const hasExactAlignment = lines.every((line) => exactMatches.has(line.startMs))
      && translated.items.length === translated.timed.length;
    if (hasExactAlignment) {
      for (const line of lines) {
        const matchedTranslation = exactMatches.get(line.startMs);
        line.translation = matchedTranslation?.text;
        line.translationWordStartMs = matchedTranslation?.wordStartMs;
      }
      unsyncedTranslation = translated.plain.length ? translated.plain.join("\n").trim() : undefined;
    } else {
      for (let index = 0; index < lines.length; index += 1) {
        lines[index].translation = translated.timed[index].text;
        lines[index].translationWordStartMs = translated.timed[index].wordStartMs;
      }
      unsyncedTranslation = translated.plain.length ? translated.plain.join("\n").trim() : undefined;
    }
  } else if (lines.length && !translated.timed.length && translated.items.length === lines.length) {
    for (let index = 0; index < lines.length; index += 1) lines[index].translation = translated.items[index].text;
    unsyncedTranslation = undefined;
  }

  const allLinesTimed = lines.length > 0 && (durationMs > 0 || original.plain.length === 0);
  const unsyncedText = allLinesTimed ? undefined : original.timed.length
    ? original.plain.join("\n").trim() || undefined
    : lyrics?.trim() || undefined;

  return { lines, unsyncedText, unsyncedTranslation };
}

function toMilliseconds(match: RegExpMatchArray) {
  const minutes = Number(match[1]);
  const seconds = Number(match[2]);
  const milliseconds = Number((match[3] ?? "0").padEnd(3, "0"));
  return (minutes * 60 + seconds) * 1_000 + milliseconds;
}
