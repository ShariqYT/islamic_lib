import { describe, expect, it } from 'vitest';
import { readPreviewArtwork } from '../apps/desktop/src/lib/preview-artwork';

function mp3WithCover(image: Buffer, mime = 'image/png') {
  const data = Buffer.concat([Buffer.from([0]), Buffer.from(`${mime}\0`), Buffer.from([3, 0]), image]);
  const frameHeader = Buffer.alloc(10); frameHeader.write('APIC'); frameHeader.writeUInt32BE(data.length, 4);
  const body = Buffer.concat([frameHeader, data]);
  const n = body.length;
  const tag = Buffer.from([73, 68, 51, 3, 0, 0, (n >> 21) & 127, (n >> 14) & 127, (n >> 7) & 127, n & 127]);
  const audioFrame = Buffer.alloc(417); audioFrame.set([0xff, 0xfb, 0x90, 0]);
  return new Blob([Buffer.concat([tag, body, audioFrame, audioFrame, audioFrame])], { type: 'audio/mpeg' });
}

describe('desktop preview artwork', () => {
  it('extracts the original embedded artwork from an audio file', async () => {
    const image = Buffer.from('89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000d49444154789c63606060f80f0001040100b51c0c020000000049454e44ae426082', 'hex');
    const result = await readPreviewArtwork(mp3WithCover(image));
    expect(result?.type).toBe('image/png');
    expect(Buffer.from(await result!.arrayBuffer())).toEqual(image);
  });
  it('falls back safely for damaged files or unsupported image types', async () => {
    expect(await readPreviewArtwork(new Blob(['not audio']))).toBeNull();
    expect(await readPreviewArtwork(mp3WithCover(Buffer.from('bad'), 'image/svg+xml'))).toBeNull();
  });
});
