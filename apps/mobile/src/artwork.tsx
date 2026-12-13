import { useEffect, useRef, useState } from 'react';
import { Music2 } from 'lucide-react';

const cache = new WeakMap<Blob, Promise<Blob | null>>();
const pending: (() => void)[] = [];
let active = 0;
const MAX_ARTWORK_BYTES = 8 * 1024 * 1024;

function runNext() {
  while (active < 2 && pending.length) pending.shift()?.();
}

/** Read embedded cover art on demand; malformed tags never block audio import. */
export function embeddedArtwork(file: Blob): Promise<Blob | null> {
  const cached = cache.get(file);
  if (cached) return cached;
  const result = new Promise<Blob | null>((resolve) => {
    pending.push(() => {
      active++;
      void (async () => {
        try {
          const { parseBlob, selectCover } = await import('music-metadata');
          const metadata = await parseBlob(file, { duration: false, maxMemoryAllocation: MAX_ARTWORK_BYTES });
          const picture = selectCover(metadata.common.picture);
          if (!picture || picture.data.byteLength > MAX_ARTWORK_BYTES || !/^image\/(jpeg|png|webp|gif)$/i.test(picture.format)) return null;
          return new Blob([new Uint8Array(picture.data)], { type: picture.format });
        } catch { return null; }
      })().then(resolve).finally(() => { active--; runNext(); });
    });
    runNext();
  });
  cache.set(file, result);
  return result;
}

/** Restrict remote artwork to IslamicLib's public catalog origin. */
export function catalogArtwork(url?: string | null): string | null {
  if (!url) return null;
  try {
    const parsed = new URL(url, 'https://islamiclib.vercel.app');
    return parsed.protocol === 'https:' && parsed.hostname === 'islamiclib.vercel.app' && !parsed.username && !parsed.password && (!parsed.port || parsed.port === '443') ? parsed.href : null;
  } catch { return null; }
}

export function Artwork({ file, url, localSource, className = 'art' }: { file?: Blob; url?: string | null; localSource?: string | null; className?: string }) {
  const element = useRef<HTMLSpanElement>(null);
  const [visible, setVisible] = useState(false);
  const [localUrl, setLocalUrl] = useState<string | null>(null);
  const [failedSources, setFailedSources] = useState<string[]>([]);
  useEffect(() => {
    setFailedSources([]);
    setVisible(false);
    const target = element.current;
    if (!target || typeof IntersectionObserver === 'undefined') { setVisible(true); return; }
    const observer = new IntersectionObserver((entries) => { if (entries.some((entry) => entry.isIntersecting)) { setVisible(true); observer.disconnect(); } }, { rootMargin: '150px' });
    observer.observe(target);
    return () => observer.disconnect();
  }, [file, url, localSource]);
  useEffect(() => {
    if (!file || !visible) { setLocalUrl(null); return; }
    let cancelled = false;
    let objectUrl: string | null = null;
    void embeddedArtwork(file).then((picture) => {
      if (!cancelled && picture) { objectUrl = URL.createObjectURL(picture); setLocalUrl(objectUrl); }
    });
    return () => { cancelled = true; if (objectUrl) URL.revokeObjectURL(objectUrl); };
  }, [file, visible]);
  const source = visible ? [localSource, localUrl, catalogArtwork(url)].find((candidate): candidate is string => Boolean(candidate) && !failedSources.includes(candidate!)) ?? null : null;
  return <span ref={element} className={`${className} artwork-frame`}>{source ? <img src={source} alt="" loading="lazy" onError={() => setFailedSources((previous) => [...previous, source])}/> : <Music2 size={22}/>}</span>;
}
