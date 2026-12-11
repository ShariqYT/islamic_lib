export type LyricTimingLine = {
  startMs?: number;
  text: string;
  wordStartMs?: number[];
};

/**
 * Fills missing line cues across the verified recording duration and estimates
 * word pacing from each line's text. Existing valid timestamps stay anchored.
 * This is a pacing estimate, not speech recognition or forced audio alignment.
 */
export function estimateLyricTimeline(input: LyricTimingLine[], durationMs: number): LyricTimingLine[] {
  if (!Number.isFinite(durationMs) || durationMs <= 0 || !input.length) return input;

  const lines = input.map((line) => ({ ...line }));
  const weights = lines.map((line) => getTextWeight(line.text));
  const anchors: Array<{ index: number; startMs: number }> = [{ index: -1, startMs: 0 }];
  let lastAnchorMs = 0;

  for (let index = 0; index < lines.length; index += 1) {
    const startMs = lines[index].startMs;
    if (startMs === undefined) continue;
    if (!Number.isFinite(startMs) || startMs < lastAnchorMs || startMs > durationMs) {
      lines[index].startMs = undefined;
      lines[index].wordStartMs = undefined;
      continue;
    }
    anchors.push({ index, startMs });
    lastAnchorMs = startMs;
  }
  anchors.push({ index: lines.length, startMs: Math.max(lastAnchorMs, durationMs) });

  for (let anchorIndex = 0; anchorIndex < anchors.length - 1; anchorIndex += 1) {
    const left = anchors[anchorIndex];
    const right = anchors[anchorIndex + 1];
    const firstWeightIndex = Math.max(0, left.index);
    const lastWeightIndex = Math.min(lines.length - 1, right.index - 1);
    const segmentWeight = weights.slice(firstWeightIndex, lastWeightIndex + 1).reduce((sum, weight) => sum + weight, 0);
    if (segmentWeight <= 0) continue;

    let elapsedWeight = 0;
    const intervalMs = Math.max(0, right.startMs - left.startMs);
    for (let index = left.index + 1; index < right.index; index += 1) {
      if (index - 1 >= firstWeightIndex) elapsedWeight += weights[index - 1];
      if (lines[index].startMs === undefined) {
        lines[index].startMs = left.startMs + Math.round((intervalMs * elapsedWeight) / segmentWeight);
      }
    }
  }

  // A captured line can continue well past its start. Do not estimate the next
  // untimed line before its final explicit word, or the player would discard
  // those word cues as overlapping the following line.
  for (let index = 1; index < lines.length; index += 1) {
    if (input[index].startMs !== undefined) continue;
    const previous = lines[index - 1];
    const lastWord = previous.wordStartMs?.at(-1);
    const nextAnchor = input.slice(index + 1).find((line) => line.startMs !== undefined)?.startMs ?? durationMs;
    const afterWord = lastWord === undefined ? 0 : Math.min(nextAnchor, lastWord + 1000);
    const minimum = Math.max(previous.startMs ?? 0, afterWord);
    lines[index].startMs = Math.max(lines[index].startMs ?? 0, minimum);
  }

  return lines.map((line, index) => {
    const startMs = line.startMs ?? 0;
    const endMs = lines[index + 1]?.startMs ?? durationMs;
    const words = splitLyricWords(line.text);
    const existingWordStarts = line.wordStartMs;
    const hasValidWordStarts = existingWordStarts !== undefined
      && existingWordStarts.length === words.length
      && existingWordStarts.every((time, wordIndex) => Number.isFinite(time)
        && time >= startMs
        && time <= endMs
        && (wordIndex === 0 || time >= existingWordStarts[wordIndex - 1]));
    return {
      ...line,
      startMs,
      ...(!hasValidWordStarts ? { wordStartMs: estimateWordStartTimes(line.text, startMs, Math.max(startMs, endMs)) } : {}),
    };
  });
}

export function estimateWordStartTimes(text: string, startMs: number, endMs: number) {
  const words = splitLyricWords(text);
  if (!words.length) return [];
  const weights = words.map(getWordWeight);
  const totalWeight = weights.reduce((sum, weight) => sum + weight, 0);
  const durationMs = Math.max(0, endMs - startMs);
  let elapsedWeight = 0;
  return weights.map((weight) => {
    const time = startMs + Math.round((durationMs * elapsedWeight) / totalWeight);
    elapsedWeight += weight;
    return time;
  });
}

export function splitLyricWords(text: string) {
  return text.trim() ? text.trim().split(/\s+/u) : [];
}

function getTextWeight(text: string) {
  const words = splitLyricWords(text);
  const wordWeight = words.reduce((sum, word) => sum + getWordWeight(word), 0);
  const linePause = /[.!?؟۔…؛;]$/u.test(text.trim()) ? 1.2 : /[,،:]$/u.test(text.trim()) ? 0.7 : 0.35;
  return Math.max(1, wordWeight + linePause);
}

function getWordWeight(word: string) {
  const letters = [...word].filter((character) => /[\p{L}\p{N}]/u.test(character)).length;
  const pause = /[.!?؟۔…؛;]$/u.test(word) ? 1.2 : /[,،:]$/u.test(word) ? 0.7 : 0;
  return Math.max(1, letters) + pause;
}
