"use client";

import { useEffect, useState } from "react";
import { hueFor } from "@/app/player/player-context";

/** Extract a hue only when the artwork server allows canvas access. Fall back without affecting playback. */
export function useArtworkHue(src: string | null | undefined, title: string) {
  const fallback = hueFor(title);
  const [sample, setSample] = useState<{ src: string; hue: number } | null>(null);
  useEffect(() => {
    if (!src) return;
    let cancelled = false;
    const image = new Image();
    image.crossOrigin = "anonymous";
    image.onload = () => {
      try {
        const canvas = document.createElement("canvas");
        canvas.width = 32; canvas.height = 32;
        const context = canvas.getContext("2d", { willReadFrequently: true });
        if (!context) return;
        context.drawImage(image, 0, 0, 32, 32);
        const pixels = context.getImageData(0, 0, 32, 32).data;
        let x = 0, y = 0, weight = 0;
        for (let i = 0; i < pixels.length; i += 4) {
          const r = pixels[i] / 255, g = pixels[i + 1] / 255, b = pixels[i + 2] / 255;
          const max = Math.max(r, g, b), min = Math.min(r, g, b), delta = max - min;
          if (delta < 0.08 || max < 0.08 || pixels[i + 3] < 128) continue;
          let hue = max === r ? ((g - b) / delta) % 6 : max === g ? (b - r) / delta + 2 : (r - g) / delta + 4;
          hue *= Math.PI / 3;
          const w = delta * (0.3 + max);
          x += Math.cos(hue) * w; y += Math.sin(hue) * w; weight += w;
        }
        if (!cancelled && weight > 0 && Math.hypot(x, y) > weight * 0.05) setSample({ src, hue: Math.round((Math.atan2(y, x) * 180 / Math.PI + 360) % 360) });
      } catch { /* Canvas may be blocked by the artwork host's CORS policy. */ }
    };
    image.src = src;
    return () => { cancelled = true; image.onload = null; };
  }, [src]);
  return sample && sample.src === src ? sample.hue : fallback;
}
