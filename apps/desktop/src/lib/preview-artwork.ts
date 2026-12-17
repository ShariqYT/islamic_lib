/** Embedded artwork for files chosen in browser preview, without uploading the audio. */
const MAX_ARTWORK_BYTES = 8 * 1024 * 1024;
const pending: (() => void)[] = [];
let running = 0;

function runNext() {
  while (running < 2 && pending.length) pending.shift()?.();
}

export function readPreviewArtwork(file: Blob): Promise<Blob | null> {
  return new Promise((resolve) => {
    pending.push(() => {
      running++;
      void (async () => {
        try {
          const { parseBlob, selectCover } = await import('music-metadata');
          const metadata = await parseBlob(file, { duration: false, maxMemoryAllocation: MAX_ARTWORK_BYTES });
          const cover = selectCover(metadata.common.picture);
          if (!cover || cover.data.byteLength > MAX_ARTWORK_BYTES || !/^image\/(jpeg|png|webp|gif)$/i.test(cover.format)) return null;
          return new Blob([new Uint8Array(cover.data)], { type: cover.format });
        } catch { return null; }
      })().then(resolve).finally(() => { running--; runNext(); });
    });
    runNext();
  });
}
