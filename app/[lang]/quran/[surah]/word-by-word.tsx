"use client";

import { useEffect, useState } from "react";

/** [transliteration, meaning] for each word of a verse, from public/quran-words (see scripts/build-quran-words.mjs). */
export type VerseWords = Array<[string, string]>;

const cache = new Map<number, Promise<VerseWords[]>>();

function loadWords(surah: number) {
  let request = cache.get(surah);
  if (!request) {
    request = fetch(`/quran-words/${surah}.json`)
      .then(async (response) => {
        if (!response.ok) throw new Error("Word-by-word meanings could not be loaded.");
        const body = await response.json() as { verses?: VerseWords[] };
        return body.verses ?? [];
      });
    request.catch(() => cache.delete(surah));
    cache.set(surah, request);
  }
  return request;
}

/** Loads a surah's word meanings the first time word-by-word is switched on. */
export function useWordByWord(surah: number, enabled: boolean) {
  const [result, setResult] = useState<{ surah: number; verses: VerseWords[] } | null>(null);
  const [failedSurah, setFailedSurah] = useState<number | null>(null);
  useEffect(() => {
    if (!enabled || result?.surah === surah) return;
    let cancelled = false;
    loadWords(surah)
      .then((verses) => { if (!cancelled) setResult({ surah, verses }); })
      .catch(() => { if (!cancelled) setFailedSurah(surah); });
    return () => { cancelled = true; };
  }, [enabled, result?.surah, surah]);
  const verses = result?.surah === surah ? result.verses : null;
  return { verses, loading: enabled && !verses && failedSurah !== surah, failed: failedSurah === surah };
}

// Waqf (pause) marks sit between words as separate tokens in the Uthmani text.
const pauseMark = /^[\u06D6-\u06ED\u0670\u08F0-\u08FF]+$/u;

/** Splits a verse into words that line up with the word-by-word data (true for all but a handful of verses). */
export function arabicWords(text: string) {
  return text.split(/\s+/).filter((token) => token && !pauseMark.test(token));
}

export function WordByWordRow({ text, words }: { text: string; words: VerseWords }) {
  const tokens = arabicWords(text);
  const aligned = tokens.length === words.length;
  return (
    <ol className="wbw-row" dir="rtl" aria-label="Word by word">
      {words.map(([transliteration, meaning], index) => (
        <li key={index} className="wbw-word">
          {aligned ? <span className="wbw-arabic quran-text" lang="ar">{tokens[index]}</span> : null}
          <span className="wbw-transliteration" lang="ar-Latn" dir="ltr">{transliteration}</span>
          <span className="wbw-meaning" dir="ltr">{meaning}</span>
        </li>
      ))}
    </ol>
  );
}
