export function buildWordStartTimes(input: {
  startMs: number;
  endMs?: number;
  previousDurationMs?: number;
  wordCount: number;
  explicitStartMs?: number[];
}) {
  const { startMs, endMs, previousDurationMs, wordCount, explicitStartMs } = input;
  if (wordCount <= 0) return [];

  if (explicitStartMs?.length === wordCount && explicitStartMs.every((time, index) => Number.isFinite(time)
      && time >= startMs
      && (endMs === undefined || time <= endMs)
      && (index === 0 || time >= explicitStartMs[index - 1]))) return explicitStartMs;

  const interval = endMs !== undefined && endMs > startMs
    ? endMs - startMs
    : previousDurationMs && previousDurationMs > 0 ? previousDurationMs : 3_000;
  return Array.from({ length: wordCount }, (_, index) => startMs + Math.floor((interval * index) / wordCount));
}

export function getCurrentWordIndex(wordStartMs: number[], positionMs: number) {
  let active = -1;
  for (let index = 0; index < wordStartMs.length; index += 1) {
    if (wordStartMs[index] <= positionMs) active = index;
    else break;
  }
  return active;
}
