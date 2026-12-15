import { describe, expect, it } from 'vitest';
import { getOfflineHisnChapter } from '../apps/desktop/src/services/hisnOffline';
import { hisnChapters } from '../apps/desktop/src/data/hisnIndex';
import ar from '../apps/desktop/src/data/hisn-offline/ar.json';
import en from '../apps/desktop/src/data/hisn-offline/en.json';

describe('offline Hisn edition', () => {
  it('covers all index chapters and pairs every translation by source ID', async () => {
    expect(ar).toHaveLength(132); expect(en).toHaveLength(132);
    for (const chapter of hisnChapters) {
      const a = ar.find((item) => item.id === chapter.id)!;
      const e = en.find((item) => item.id === chapter.id)!;
      expect(a, `Arabic chapter ${chapter.id}`).toBeDefined();
      expect(e, `English chapter ${chapter.id}`).toBeDefined();
      const result = await getOfflineHisnChapter(chapter.id);
      expect(result).toHaveLength(a.array.length);
      expect(result.length).toBeGreaterThan(0);
      expect(new Set(a.array.map((item) => item.id)).size).toBe(a.array.length);
      expect(new Set(e.array.map((item) => item.id)).size).toBe(e.array.length);
      expect(new Set(a.array.map((item) => item.id))).toEqual(new Set(e.array.map((item) => item.id)));
      for (const item of result) {
        expect(item.ARABIC_TEXT).toBe(a.array.find((source) => source.id === item.ID)?.text);
        expect(item.TRANSLATED_TEXT).toBe(e.array.find((source) => source.id === item.ID)?.text);
        expect(item.AUDIO).toBeUndefined();
      }
    }
  });
  it('rejects invalid chapter IDs', async () => {
    await expect(getOfflineHisnChapter(0)).rejects.toThrow();
    await expect(getOfflineHisnChapter(133)).rejects.toThrow();
  });
});
