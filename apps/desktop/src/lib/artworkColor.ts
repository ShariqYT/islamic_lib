/** Pick a representative, moderately saturated cover color, ignoring transparent pixels. */
export function artworkColorFromPixels(pixels: Uint8ClampedArray): string | null {
  const buckets = new Map<number, { weight: number; r: number; g: number; b: number }>();
  for (let i = 0; i + 3 < pixels.length; i += 4) {
    const r = pixels[i]!, g = pixels[i + 1]!, b = pixels[i + 2]!, alpha = pixels[i + 3]! / 255;
    const max = Math.max(r, g, b), min = Math.min(r, g, b);
    if (alpha < .5 || max < 28 || min > 238) continue;
    const saturation = max ? (max - min) / max : 0;
    const weight = alpha * (0.35 + saturation * 1.4) * (max > 55 && max < 220 ? 1 : .7);
    const key = (r >> 5) * 64 + (g >> 5) * 8 + (b >> 5);
    const bucket = buckets.get(key) ?? { weight: 0, r: 0, g: 0, b: 0 };
    bucket.weight += weight; bucket.r += r * weight; bucket.g += g * weight; bucket.b += b * weight;
    buckets.set(key, bucket);
  }
  let best: { weight: number; r: number; g: number; b: number } | undefined;
  for (const bucket of buckets.values()) if (!best || bucket.weight > best.weight) best = bucket;
  return best ? `rgb(${Math.round(best.r / best.weight)}, ${Math.round(best.g / best.weight)}, ${Math.round(best.b / best.weight)})` : null;
}

/** Cross-origin images may not permit canvas reads; callers retain their theme fallback. */
export function readArtworkColor(src: string): Promise<string | null> {
  return new Promise((resolve) => {
    const image = new Image();
    image.crossOrigin = "anonymous";
    image.onload = () => {
      try {
        const canvas = document.createElement("canvas");
        canvas.width = 32; canvas.height = 32;
        const context = canvas.getContext("2d", { willReadFrequently: true });
        if (!context) return resolve(null);
        context.drawImage(image, 0, 0, 32, 32);
        resolve(artworkColorFromPixels(context.getImageData(0, 0, 32, 32).data));
      } catch { resolve(null); }
    };
    image.onerror = () => resolve(null);
    image.src = src;
  });
}
