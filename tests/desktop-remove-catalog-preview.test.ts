// @vitest-environment jsdom
import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { usePlayer } from '../apps/desktop/src/stores/player';

describe('retired catalog previews', () => {
  it('removes saved preview references without touching real recordings', async () => {
    const sample = '__islamiclib_catalog_preview__-dawn';
    const real = 'real-recording';
    const migrate = usePlayer.persist.getOptions().migrate!;
    const old = { tracks: [{ id: sample }, { id: real }], trackSnapshots: { [sample]: {}, [real]: {} }, queue: [sample, real], currentId: sample, elapsed: 12, favorites: [sample, real], recentIds: [sample, real], playlists: [{ id: 'mine', name: 'Mine', ids: [sample, real] }], playCounts: { [sample]: 2, [real]: 1 }, listeningSeconds: { [sample]: 4, [real]: 3 }, positions: { [sample]: 10, [real]: 4 } };
    const migrated = await migrate(old, 7);
    expect(migrated.queue).toEqual([real]);
    expect(migrated.currentId).toBe('');
    expect(migrated.favorites).toEqual([real]);
    expect(migrated.playlists[0].ids).toEqual([real]);
    expect(Object.keys(migrated.trackSnapshots)).toEqual([real]);
    expect(migrated.tracks).toEqual([{ id: real }]);
  });
  it('does not ship or load the preview assets', () => {
    expect(existsSync('apps/desktop/public/demo/catalog-sample.wav')).toBe(false);
    for (const name of ['sample', 'dawn', 'garden', 'night']) expect(existsSync(`apps/desktop/public/demo/catalog-${name}.png`)).toBe(false);
    expect(readFileSync('apps/desktop/src/pages/OnlinePage.tsx', 'utf8')).not.toContain('catalogDemo');
  });
});
