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
