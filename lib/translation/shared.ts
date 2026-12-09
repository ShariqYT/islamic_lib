export const translationLanguages = [
  { id: "hi", name: "Hindi", dir: "ltr" }, { id: "bn", name: "Bengali", dir: "ltr" },
  { id: "ur", name: "Urdu", dir: "rtl" }, { id: "ar", name: "Arabic", dir: "rtl" },
  { id: "id", name: "Indonesian", dir: "ltr" }, { id: "tr", name: "Turkish", dir: "ltr" },
  { id: "fr", name: "French", dir: "ltr" }, { id: "es", name: "Spanish", dir: "ltr" },
  { id: "zh", name: "Chinese (Simplified)", dir: "ltr" }, { id: "en", name: "English", dir: "ltr" },
] as const;
export type TranslationLanguage = (typeof translationLanguages)[number]["id"];
export function translationLanguage(id: string) { return translationLanguages.find((language) => language.id === id); }
export type TranslatableLyrics = { lines: Array<{ text: string }>; unsyncedText?: string };
export function lyricsText(lyrics: TranslatableLyrics) { return [...lyrics.lines.map((line) => line.text), ...(lyrics.unsyncedText ? [lyrics.unsyncedText] : [])]; }
export function translationBatches(strings: string[]) {
  const batches: string[][] = []; let current: string[] = [], size = 0;
  for (const text of strings) {
    if (text.length > 10000) throw new Error("A passage is too long to translate. Split it into smaller lyric lines first.");
    if (current.length && (current.length >= 40 || size + text.length > 6000)) { batches.push(current); current = []; size = 0; }
    current.push(text); size += text.length;
  }
  if (current.length) batches.push(current);
  return batches;
}
export function validTranslations(original: string[], translated: unknown): translated is string[] {
  const placeholders = (value: string) => (value.match(/\{[^{}]+\}/g) || []).sort().join("|");
  return Array.isArray(translated) && translated.length === original.length && translated.every((line, i) => typeof line === "string" && line.length <= 14000 && (!original[i].trim() || line.trim()) && placeholders(line) === placeholders(original[i]));
}
