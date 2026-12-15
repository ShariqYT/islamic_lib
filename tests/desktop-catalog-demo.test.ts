// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import { CATALOG_DEMO_SLUG, catalogDemoDetail, catalogDemoTracks, isCatalogDemo } from '../apps/desktop/src/lib/catalogDemo';
import { apiTrackToTrack, getTrackDetail, getTrackLyrics } from '../apps/desktop/src/services/api';

describe('bundled catalog test recording', () => {
  it('loads artwork and timed sample text without a network call', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch');
    const detail = await getTrackDetail(CATALOG_DEMO_SLUG);
    const lyrics = await getTrackLyrics(CATALOG_DEMO_SLUG);
    expect(detail.description).toContain('not sung lyrics');
    expect(catalogDemoTracks()).toHaveLength(8);
    for (const item of catalogDemoTracks()) {
      expect(isCatalogDemo(item.slug)).toBe(true);
      expect((await getTrackDetail(item.slug)).title).toBe(item.title);
      expect(apiTrackToTrack(item).onlineId).toBeUndefined();
    }
    expect(isCatalogDemo(`${CATALOG_DEMO_SLUG}-unknown`)).toBe(false);
    expect(detail.lyrics?.lines?.map((line) => line.startMs)).toEqual([0, 4000, 8000, 12000]);
    expect(lyrics.lyrics).toEqual(detail.lyrics);
    const track = apiTrackToTrack(detail);
    expect(track.source).toBe('online');
    expect(track.onlineId).toBeUndefined();
    expect(track.artworkUrl).toContain('/demo/catalog-sample.png');
    expect(track.catalogLyrics).toEqual(detail.lyrics);
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });
  it('ships a real 16-second WAV and cover art', () => {
    const audio = readFileSync('apps/desktop/public/demo/catalog-sample.wav');
    expect(audio.subarray(0, 4).toString()).toBe('RIFF');
    expect(audio.subarray(8, 12).toString()).toBe('WAVE');
    expect(audio.readUInt32LE(40) / audio.readUInt32LE(28)).toBe(catalogDemoDetail().durationSeconds);
    expect(readFileSync('apps/desktop/public/demo/catalog-sample.png').subarray(1, 4).toString()).toBe('PNG');
  });
  it('routes sample playback and scrubbing through the real audio engine', () => {
    const read = (path: string) => readFileSync(`apps/desktop/src/${path}`, 'utf8');
    expect(read('components/NativeAudio.tsx')).toContain('catalogDemoAsset("catalog-sample.wav")');
    expect(read('components/SeekBar.tsx')).toContain('isCatalogDemo(current?.slug)');
    expect(read('App.tsx')).toContain('!isCatalogDemo(current?.slug)) tick()');
    expect(read('pages/OnlinePage.tsx')).toContain('onOpenDetails={() => setDetailSlug(track.slug!)}');
    expect(read('pages/OnlinePage.tsx')).toContain('setPreviewCatalog(true)');
    expect(read('pages/OnlinePage.tsx')).toContain('Sample catalog preview');
  });
});
