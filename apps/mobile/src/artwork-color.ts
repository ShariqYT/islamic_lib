import { useEffect, useMemo, useState, type CSSProperties } from 'react';
import { catalogArtwork, embeddedArtwork } from './artwork';

type RGB = [number, number, number];
const luminance = (rgb: RGB) => rgb.map((v) => { const x = v / 255; return x <= .04045 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4; }).reduce((sum, value, i) => sum + value * [0.2126, 0.7152, 0.0722][i]!, 0);
/** Choose a representative colorful cluster, ignoring transparent pixels. */
export function dominantArtworkColor(pixels: ArrayLike<number>): RGB | null {
  const bins = new Map<string, { r: number; g: number; b: number; count: number }>();
  for (let i = 0; i + 3 < pixels.length; i += 4) {
    const r = pixels[i]!, g = pixels[i + 1]!, b = pixels[i + 2]!;
    if (pixels[i + 3]! < 153) continue;
    const key = `${r >> 5},${g >> 5},${b >> 5}`;
    const bin = bins.get(key) ?? { r: 0, g: 0, b: 0, count: 0 };
    bin.r += r; bin.g += g; bin.b += b; bin.count++; bins.set(key, bin);
  }
  let best: RGB | null = null, bestScore = -1;
  for (const bin of bins.values()) {
    const rgb: RGB = [bin.r / bin.count, bin.g / bin.count, bin.b / bin.count];
    const max = Math.max(...rgb), min = Math.min(...rgb), saturation = max ? (max - min) / max : 0;
    const score = bin.count * (1 + saturation * 1.5) * (max < 35 || min > 245 ? .3 : 1);
    if (score > bestScore) { bestScore = score; best = rgb.map(Math.round) as RGB; }
  }
  return best;
}
/** Lift or darken the color for ambient glow against the current light/dark surface. */
export function artworkAccent(color: RGB, light: boolean): { accent: string; ink: string; background: string } {
  let result = [...color] as RGB;
  for (let i = 0; i < 30 && (light ? luminance(result) > .12 : luminance(result) < .36); i++) {
    result = result.map((v) => Math.round(v + ((light ? 0 : 255) - v) * .08)) as RGB;
  }
  const css = (rgb: RGB) => `rgb(${rgb.join(' ')})`;
  return { accent: css(result), ink: luminance(result) > .179 ? '#000000' : '#ffffff', background: css(color) };
}

/** Artwork supplies atmosphere only; interactive controls inherit the app theme. */
export function artworkPlayerStyle(color: RGB, light: boolean): CSSProperties {
  const palette = artworkAccent(color, light);
  return { '--artwork-color': palette.background, '--artwork-accent': palette.accent, '--artwork-glow': `color-mix(in srgb, ${palette.accent} 25%, transparent)` } as CSSProperties;
}

export function useArtworkColors(file?: Blob, url?: string | null, localSource?: string | null, light = false): CSSProperties | undefined {
  const [color, setColor] = useState<RGB | null>(null);
  useEffect(() => {
    let cancelled = false, objectUrl: string | undefined, image: HTMLImageElement | undefined;
    setColor(null);
    const load = async () => {
      let embedded: string | undefined;
      if (file) { const blob = await embeddedArtwork(file); if (cancelled) return; if (blob) embedded = objectUrl = URL.createObjectURL(blob); }
      const sources = [localSource, embedded, catalogArtwork(url)].filter((value): value is string => Boolean(value));
      for (const source of sources) {
        if (cancelled) return;
        const pixels = await new Promise<RGB | null>((resolve) => {
          const current = new Image(); image = current;
          if (/^https?:/i.test(source)) current.crossOrigin = 'anonymous';
          current.onerror = () => resolve(null);
          current.onload = () => {
            try {
              const canvas = document.createElement('canvas'); canvas.width = canvas.height = 32;
              const context = canvas.getContext('2d', { willReadFrequently: true });
              if (!context) return resolve(null);
              context.drawImage(current, 0, 0, 32, 32);
              resolve(dominantArtworkColor(context.getImageData(0, 0, 32, 32).data));
            } catch { resolve(null); }
          };
          current.src = source;
        });
        if (pixels && !cancelled) { setColor(pixels); return; }
      }
    };
    void load();
    return () => { cancelled = true; if (image) { image.onload = null; image.onerror = null; image.src = ''; } if (objectUrl) URL.revokeObjectURL(objectUrl); };
  }, [file, url, localSource]);
  return useMemo(() => {
    if (!color) return undefined;
    return artworkPlayerStyle(color, light);
  }, [color, light]);
}
