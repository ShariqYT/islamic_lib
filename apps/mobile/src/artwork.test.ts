import { describe, expect, it } from 'vitest';
import { catalogArtwork, embeddedArtwork } from './artwork';

describe('artwork', () => {
  it('only permits catalog artwork from the IslamicLib HTTPS origin', () => {
    expect(catalogArtwork('/api/catalog/tracks/a/artwork')).toBe('https://islamiclib.vercel.app/api/catalog/tracks/a/artwork');
    expect(catalogArtwork('https://islamiclib.vercel.app.evil.test/a')).toBeNull();
    expect(catalogArtwork('https://user@islamiclib.vercel.app/a')).toBeNull();
    expect(catalogArtwork('http://islamiclib.vercel.app/a')).toBeNull();
    expect(catalogArtwork('https://islamiclib.vercel.app:444/a')).toBeNull();
  });
  it('tolerates unrecognised and malformed audio', async () => {
    expect(await embeddedArtwork(new Blob(['not audio'], { type: 'audio/mpeg' }))).toBeNull();
  });
  it('extracts an embedded front cover from a FLAC picture block', async () => {
    const number = (value: number) => Uint8Array.of(value >>> 24, value >>> 16 & 255, value >>> 8 & 255, value & 255);
    const mime = new TextEncoder().encode('image/png');
    const picture = Uint8Array.of(137, 80, 78, 71, 13, 10, 26, 10);
    const content = new Blob([number(3), number(mime.length), mime, number(0), number(1), number(1), number(24), number(0), number(picture.length), picture]);
    const length = content.size;
    const file = new Blob([new TextEncoder().encode('fLaC'), Uint8Array.of(0, 0, 0, 34), new Uint8Array(34), Uint8Array.of(0x86, length >>> 16, length >>> 8 & 255, length & 255), content], { type: 'audio/flac' });
    const result = await embeddedArtwork(file);
    expect(result?.type).toBe('image/png');
    expect(result?.size).toBe(picture.length);
  });
});
