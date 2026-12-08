import { afterEach, describe, expect, it, vi } from 'vitest';
import { fetchChapterData, parseChapterData } from '../apps/mobile-rn/src/quranData';

describe('mobile Quran chapter data', () => {
  afterEach(() => vi.unstubAllGlobals());
  it('reports a network failure rather than showing another surah', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
    await expect(fetchChapterData('https://example.test/chapter')).rejects.toThrow('Could not load this surah');
  });
  it('rejects wrong, incomplete or unordered surah data', () => {
    expect(() => parseChapterData(JSON.stringify({ id: 1, verses: [] }), 3, 7)).toThrow('does not match');
    expect(() => parseChapterData(JSON.stringify({ id: 3, verses: [{ id: 2, text: 'text' }] }), 3, 1)).toThrow('does not match');
  });
  it('accepts complete data for the requested surah', () => {
    const data = { id: 1, verses: Array.from({ length: 7 }, (_, i) => ({ id: i + 1, text: `verse ${i + 1}` })) };
    expect(parseChapterData(JSON.stringify(data), 1, 7).verses).toHaveLength(7);
  });
});
