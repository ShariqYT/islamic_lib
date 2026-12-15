import type { HisnEntry } from './api';

type SourceEntry = { id: number; text: string };
type SourceChapter = { id: number; array: SourceEntry[] };

/** Pair source entries by ID, never by a guessed translation or audio URL. */
export async function getOfflineHisnChapter(id: number): Promise<HisnEntry[]> {
  if (!Number.isInteger(id) || id < 1 || id > 132) throw new Error('Unknown chapter');
  const [arModule, enModule] = await Promise.all([import('../data/hisn-offline/ar.json'), import('../data/hisn-offline/en.json')]);
  const arabic = (arModule.default as SourceChapter[]).find((chapter) => chapter.id === id);
  const english = (enModule.default as SourceChapter[]).find((chapter) => chapter.id === id);
  if (!arabic || !english || !arabic.array.length) throw new Error('Offline chapter is unavailable');
  const translations = new Map(english.array.map((entry) => [entry.id, entry.text]));
  return arabic.array.map((entry) => ({ ID: entry.id, ARABIC_TEXT: entry.text, TRANSLATED_TEXT: translations.get(entry.id) ?? '', REPEAT: 1 }));
}
