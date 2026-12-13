import { useEffect, useState, type CSSProperties } from 'react';
import { catalogArtwork, embeddedArtwork } from './artwork';

type Props = { file?: Blob; url?: string | null; localSource?: string | null; className?: string };
type ArtworkStyle = CSSProperties & { '--artwork-color'?: string };

/** Reuses embedded cover art for an ambient player backdrop, including local files. */
export function ArtworkBackdrop({ file, url, localSource, className = '' }: Props) {
  const [source, setSource] = useState<string | null>(null);
  const [color, setColor] = useState('var(--accent)');
  useEffect(() => {
    let active = true;
    let objectUrl: string | null = null;
    setSource(null); setColor('var(--accent)');
    if (localSource) setSource(localSource);
    else if (file) {
      void embeddedArtwork(file).then((picture) => {
        if (!active || !picture) return;
        objectUrl = URL.createObjectURL(picture); setSource(objectUrl);
      });
    } else setSource(catalogArtwork(url));
    return () => { active = false; if (objectUrl) URL.revokeObjectURL(objectUrl); };
  }, [file, url, localSource]);
  const style: ArtworkStyle = { '--artwork-color': color };
  return <div className={`artwork-backdrop ${className}`} style={style} aria-hidden="true">
    {source && <img src={source} alt="" onLoad={(event) => {
      try {
        const canvas = document.createElement('canvas'); canvas.width = canvas.height = 24;
        const ctx = canvas.getContext('2d', { willReadFrequently: true }); if (!ctx) return;
        ctx.drawImage(event.currentTarget, 0, 0, 24, 24);
        const pixels = ctx.getImageData(0, 0, 24, 24).data;
        let r = 0, g = 0, b = 0, count = 0;
        for (let i = 0; i < pixels.length; i += 16) {
          const alpha = (pixels[i + 3] ?? 0) / 255; if (alpha < 0.6) continue;
          r += pixels[i]!; g += pixels[i + 1]!; b += pixels[i + 2]!; count++;
        }
        if (count) setColor(`rgb(${Math.round(r / count)} ${Math.round(g / count)} ${Math.round(b / count)})`);
      } catch { /* A remote image without CORS headers still renders as the backdrop. */ }
    }} />}
  </div>;
}
