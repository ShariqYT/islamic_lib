import { afterEach, describe, expect, it, vi } from 'vitest';
import { getSurah, globalVerseNumber, recitationUrl, translationDirection } from '../apps/desktop/src/services/quran';

describe('Android shared Quran data', () => {
  afterEach(() => vi.unstubAllGlobals());
  it('propagates network failure instead of substituting a different surah', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
    await expect(getSurah(114)).rejects.toThrow('offline');
  });
  it('maps verse recitations to the correct global verse number', () => {
    expect(globalVerseNumber(1, 1)).toBe(1);
    expect(globalVerseNumber(2, 1)).toBe(8);
    expect(recitationUrl(2, 1)).toContain('/8.mp3');
    expect(translationDirection('ur')).toBe('rtl');
    expect(translationDirection('en')).toBe('ltr');
  });
});
