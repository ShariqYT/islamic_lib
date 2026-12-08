/** Validate cached or downloaded chapter data before showing it as scripture. */
export function parseChapterData(raw: string, surahId: number, expectedCount: number) {
  const data = JSON.parse(raw);
  if (Number(data?.id) !== surahId || !Array.isArray(data.verses) || data.verses.length !== expectedCount || data.verses.some((verse: any, index: number) => Number(verse.id) !== index + 1 || typeof verse.text !== 'string' || !verse.text.trim())) {
    throw new Error('The surah data is incomplete or does not match the requested surah. Please retry.');
  }
  return data;
}

export async function fetchChapterData(url: string): Promise<string> {
  try {
    const response = await fetch(url);
    if (!response.ok) throw new Error('Request failed');
    return await response.text();
  } catch {
    throw new Error('Could not load this surah. Check your connection and retry.');
  }
}
