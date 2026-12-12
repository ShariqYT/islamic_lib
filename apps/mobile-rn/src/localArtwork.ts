import { Platform } from 'react-native';
import { requireOptionalNativeModule } from 'expo';

interface ArtworkModule { extractArtwork(source: string): Promise<string | null> }
const native = Platform.OS === 'android' ? requireOptionalNativeModule<ArtworkModule>('AudioFx') : null;
const cache = new Map<string, Promise<string | null>>();
const pending: (() => void)[] = [];
let active = 0;
const LIMIT = 3;

function runNext() {
  while (active < LIMIT && pending.length) pending.shift()?.();
}

/** Coalesce visible-row requests and limit native file I/O. No network traffic. */
export function getLocalArtwork(source: string): Promise<string | null> {
  if (!native || !/^(file|content):\/\//i.test(source)) return Promise.resolve(null);
  const prior = cache.get(source);
  if (prior) return prior;
  const result = new Promise<string | null>((resolve) => {
    pending.push(() => {
      active += 1;
      Promise.resolve().then(() => native.extractArtwork(source)).catch(() => null).then(resolve).finally(() => {
        active -= 1;
        runNext();
      });
    });
    runNext();
  });
  cache.set(source, result);
  if (cache.size > 512) cache.delete(cache.keys().next().value!);
  return result;
}
