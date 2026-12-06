import { useEffect, useRef } from "react";
import { currentAudioAnalyser } from "../services/audioGraph";

/**
 * Canvas visualizer for the loopback audio analyser.
 * Modes: Spectrum, Waveform, Mirror (symmetric bars), Halo (radial ring),
 *        Nebula (golden-angle orbit of frequency-reactive light motes),
 *        NCS — the NoCopyrightSounds-style Trap Circle: a full-360° mirrored
 *        radial spectrum around a pulsing neon core.
 */
export function AudioVisualizer({
  playing,
  mode,
  native,
  quality,
}: {
  playing: boolean;
  mode: string;
  native: boolean;
  quality: "efficient" | "balanced" | "high";
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context) return;
    let frame = 0;
    let lastFrame = 0;
    // Canvas CSS-pixel dimensions, refreshed by the ResizeObserver only —
    // reading layout every frame would force style/layout work per frame.
    let viewWidth = 1;
    let viewHeight = 1;
    // The accent colour is read at most twice a second; getComputedStyle on
    // every frame forces the engine to resolve styles all over again.
    let accentCache = { r: 184, g: 166, b: 255 };
    let accentCacheAt = 0;
    // Reused analyser read-back buffers (avoid per-frame allocation).
    let freqBuf: Uint8Array<ArrayBuffer> | null = null;
    let timeBuf: Uint8Array<ArrayBuffer> | null = null;
    // Soft radial-glow sprites for the nebula motes (cheaper + smoother
    // than per-mote shadowBlur, which dominates mobile/integrated GPUs).
    const sprites = new Map<string, HTMLCanvasElement>();
    const glowSprite = (r: number, g: number, b: number) => {
      const key = `${r},${g},${b}`;
      let sprite = sprites.get(key);
      if (sprite) return sprite;
      sprite = document.createElement("canvas");
      sprite.width = 64;
      sprite.height = 64;
      const sctx = sprite.getContext("2d")!;
      const gradient = sctx.createRadialGradient(32, 32, 0, 32, 32, 32);
      gradient.addColorStop(0, `rgba(${key},1)`);
      gradient.addColorStop(0.32, `rgba(${key},0.55)`);
      gradient.addColorStop(1, `rgba(${key},0)`);
      sctx.fillStyle = gradient;
      sctx.fillRect(0, 0, 64, 64);
      sprites.set(key, sprite);
      return sprite;
    };
    const frameInterval =
      quality === "efficient"
        ? 1000 / 15
        : quality === "balanced"
          ? 1000 / 30
          : 1000 / 60;
    let analyser = currentAudioAnalyser();
    const reduceMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    const normalized = mode.toLowerCase();
    const wantsWave = normalized.includes("wave");
    const wantsMirror = normalized.includes("mirror");
    const wantsHalo = normalized.includes("halo");
    const wantsNebula = normalized.includes("nebula");
    const wantsNcs = normalized.includes("ncs");
    let nebulaAngle = 0;
    let ncsAngle = 0;

    const resize = () => {
      const box = canvas.getBoundingClientRect();
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      const cssWidth = Math.max(1, box.width);
      const cssHeight = Math.max(1, box.height);
      canvas.width = Math.max(1, Math.round(cssWidth * ratio));
      canvas.height = Math.max(1, Math.round(cssHeight * ratio));
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      viewWidth = cssWidth;
      viewHeight = cssHeight;
      draw();
    };

    const accentRgb = () => {
      const now = performance.now();
      if (now - accentCacheAt < 500) return accentCache;
      const style = getComputedStyle(document.documentElement);
      const accent =
        style.getPropertyValue("--accent").trim() || "#b8a6ff";
      const hex = accent.replace("#", "");
      if (hex.length === 3) {
        const r = parseInt(hex[0]! + hex[0]!, 16);
        const g = parseInt(hex[1]! + hex[1]!, 16);
        const b = parseInt(hex[2]! + hex[2]!, 16);
        return { r, g, b };
      }
      const num = Number.parseInt(hex.slice(0, 6), 16);
      accentCache = Number.isFinite(num)
        ? { r: (num >> 16) & 255, g: (num >> 8) & 255, b: num & 255 }
        : { r: 184, g: 166, b: 255 };
      accentCacheAt = now;
      return accentCache;
    };

    const draw = () => {
      const width = viewWidth;
      const height = viewHeight;
      context.clearRect(0, 0, width, height);
      const accent = accentRgb();
      context.fillStyle = `rgb(${accent.r}, ${accent.g}, ${accent.b})`;
      context.strokeStyle = `rgb(${accent.r}, ${accent.g}, ${accent.b})`;
      context.globalAlpha = native ? (playing ? 0.78 : 0.2) : 0.85;

      // Browser preview has no loopback analyser — synthesize a musical
      // pseudo-spectrum so the visualizer is alive everywhere.
      const t = performance.now() / 1000;
      const synth = (count: number) => {
        const arr = new Uint8Array(count);
        for (let i = 0; i < count; i++) {
          const p = i / count;
          if (playing) {
            const envelope = Math.max(0.3, 1 - Math.abs(p - 0.42) * 1.25);
            const wave =
              Math.sin(t * 2.4 + i * 0.38) * 0.55 +
              Math.sin(t * 3.9 + i * 0.15 + 1.7) * 0.3 +
              Math.sin(t * 1.2 + i * 1.02 + 4.2) * 0.18;
            arr[i] = Math.max(10, Math.min(255, (118 + wave * 138) * envelope));
          } else {
            arr[i] = 15 + Math.sin(t * 1.5 + i * 0.22) * 6;
          }
        }
        return arr;
      };
      const synthWave = (count: number) => {
        const arr = new Uint8Array(count);
        for (let i = 0; i < count; i++) {
          const p = i / count;
          if (playing) {
            const amp = 84 * (0.6 + 0.4 * Math.sin(t * 1.9 + 0.6));
            arr[i] = Math.max(0, Math.min(255, 128 + Math.sin(p * 24 + t * 5.4) * amp * Math.sin(p * Math.PI + t * 0.7)));
          } else {
            arr[i] = 128 + Math.sin(p * 5 + t * 1.25) * 3.5;
          }
        }
        return arr;
      };

      const live = Boolean(analyser) && playing && native;
      const data = (() => {
        if (wantsWave) {
          if (live && analyser) {
            if (!timeBuf || timeBuf.length !== analyser.fftSize)
              timeBuf = new Uint8Array(analyser.fftSize);
            analyser.getByteTimeDomainData(timeBuf);
            return timeBuf;
          }
          return synthWave(1024);
        }
        if (live && analyser) {
          if (!freqBuf || freqBuf.length !== analyser.frequencyBinCount)
            freqBuf = new Uint8Array(analyser.frequencyBinCount);
          analyser.getByteFrequencyData(freqBuf);
          return freqBuf;
        }
        return synth(96);
      })();

      {

        if (wantsWave) {
          const denominator = data.length - 1;
          const gradient = context.createLinearGradient(0, 0, width, 0);
          gradient.addColorStop(0, `rgba(${accent.r}, ${accent.g}, ${accent.b}, 0.05)`);
          gradient.addColorStop(0.18, `rgba(${accent.r}, ${accent.g}, ${accent.b}, 0.95)`);
          gradient.addColorStop(0.82, `rgba(${accent.r}, ${accent.g}, ${accent.b}, 0.95)`);
          gradient.addColorStop(1, `rgba(${accent.r}, ${accent.g}, ${accent.b}, 0.05)`);
          context.strokeStyle = gradient;
          context.beginPath();
          data.forEach((value, index) => {
            const x = (index / denominator) * width;
            const y = (value / 255) * height;
            if (index === 0) context.moveTo(x, y);
            else context.lineTo(x, y);
          });
          context.lineWidth = 1.75;
          context.stroke();
          // soft glow pass
          context.globalAlpha = 0.22;
          context.lineWidth = 6;
          context.stroke();
          return;
        }

        if (wantsMirror) {
          const barLimit =
            quality === "efficient" ? 28 : quality === "balanced" ? 44 : 56;
          const count = Math.min(barLimit, Math.floor(data.length / 2));
          const gap = 3;
          const bar = Math.max(2, (width - gap * (count - 1)) / count);
          const mid = height / 2;
          for (let i = 0; i < count; i++) {
            const sample = data[Math.floor((i * data.length) / count / 1.6)] ?? 0;
            const h = Math.max(2, (sample / 255) * mid * 0.92);
            context.globalAlpha = 0.3 + (sample / 255) * 0.6;
            context.beginPath();
            context.roundRect(i * (bar + gap), mid - h, bar, h * 2, 2);
            context.fill();
          }
          return;
        }

        if (wantsNebula) {
          const cx = width / 2;
          const cy = height / 2;
          const reach = Math.min(width, height) * 0.46;
          const points =
            quality === "efficient" ? 40 : quality === "balanced" ? 64 : 88;
          let bass = 0;
          for (let i = 0; i < 8; i++) bass += data[i] ?? 0;
          bass /= 8 * 255;
          nebulaAngle += 0.012 + bass * 0.03;
          context.globalAlpha = 0.1 + bass * 0.12;
          context.beginPath();
          context.arc(cx, cy, reach * (0.5 + bass * 0.3), 0, Math.PI * 2);
          context.fill();
          for (let i = 0; i < points; i++) {
            const t = i / points;
            const bin = Math.min(
              data.length - 1,
              Math.floor(Math.pow(t, 1.5) * data.length * 0.72),
            );
            const sample = (data[bin] ?? 0) / 255;
            const angle = i * 2.399963 + nebulaAngle;
            const orbit = (0.16 + t * 0.84) * reach * (1 + sample * 0.28 + bass * 0.12);
            const x = cx + Math.cos(angle) * orbit;
            const y = cy + Math.sin(angle) * orbit;
            const radius = 0.7 + sample * 2.6;
            const sprite = glowSprite(accent.r, accent.g, accent.b);
            const size = radius * (7 + sample * 5);
            context.globalAlpha = 0.3 + sample * 0.7;
            context.drawImage(sprite, x - size / 2, y - size / 2, size, size);
          }
          return;
        }

        if (wantsNcs) {
          // The NCS "Trap Circle" (NoCopyrightSounds / NoCopyrightNation):
          // a near-black core with a hot neon rim, wrapped in a dense,
          // mirrored, full-360° spectrum of thin radial spikes whose
          // silhouette is a smooth Bézier curve — lows at the base,
          // highs at the apex — plus white-hot bar tips on the peaks.
          const cx = width / 2;
          const cy = height / 2;
          const minDim = Math.min(width, height);
          const maxSpike = minDim * 0.24;
          const barCount =
            quality === "efficient" ? 72 : quality === "balanced" ? 108 : 144;
          let bass = 0;
          for (let i = 0; i < 10; i++) bass += data[i] ?? 0;
          bass /= 2550;
          ncsAngle += 0.002 + bass * 0.004;
          const discR = minDim * 0.2 * (1 + bass * 0.16);
          const accentCss = `${accent.r}, ${accent.g}, ${accent.b}`;
          // ambient core glow
          const sprite = glowSprite(accent.r, accent.g, accent.b);
          const glowSize = discR * (3.2 + bass * 1.6);
          context.globalAlpha = 0.5 + bass * 0.3;
          context.drawImage(sprite, cx - glowSize / 2, cy - glowSize / 2, glowSize, glowSize);
          // core: near-black disc, accent bleeding in at the rim
          const grad = context.createRadialGradient(cx, cy, 0, cx, cy, discR);
          grad.addColorStop(0, "rgba(5,8,16,0.96)");
          grad.addColorStop(0.74, "rgba(5,8,16,0.8)");
          grad.addColorStop(0.9, `rgba(${accentCss}, 0.9)`);
          grad.addColorStop(1, `rgba(${accentCss}, 0.05)`);
          context.globalAlpha = 0.97;
          context.fillStyle = grad;
          context.beginPath();
          context.arc(cx, cy, discR, 0, Math.PI * 2);
          context.fill();
          // crisp rim — the circle the bars grow from
          context.globalAlpha = 0.78 + bass * 0.22;
          context.strokeStyle = `rgba(${accentCss}, 0.98)`;
          context.lineWidth = 1.6 + bass * 2.6;
          context.beginPath();
          context.arc(cx, cy, discR, 0, Math.PI * 2);
          context.stroke();
          // inner bass shockwave
          if (bass > 0.03) {
            context.globalAlpha = 0.1 + bass * 0.36;
            context.lineWidth = 2.5 + bass * 8;
            context.beginPath();
            context.arc(cx, cy, discR * 0.8, 0, Math.PI * 2);
            context.stroke();
          }
          // spectrum — full 360°, mirrored about the vertical axis
          const step = (Math.PI * 2) / barCount;
          const inner = discR + 2;
          const spikeW = Math.max(1.1, ((Math.PI * 2 * inner) / barCount) * 0.68);
          const tipW = spikeW * 0.52;
          const heights = new Float32Array(barCount);
          const angles = new Float32Array(barCount);
          for (let i = 0; i < barCount; i++) {
            const t = i / barCount;
            const half = t < 0.5 ? t * 2 : (1 - t) * 2;
            const bin = Math.min(
              data.length - 1,
              Math.floor(Math.pow(half, 1.5) * data.length * 0.72),
            );
            const sample = (data[bin] ?? 0) / 255;
            const len = Math.max(1.5, Math.pow(sample, 1.3) * maxSpike);
            heights[i] = len;
            angles[i] = i * step + ncsAngle - Math.PI / 2;
            const cosA = Math.cos(angles[i]);
            const sinA = Math.sin(angles[i]);
            // body of the spike
            context.globalAlpha = 0.3 + sample * 0.7;
            context.strokeStyle = `rgba(${accentCss}, ${0.4 + sample * 0.6})`;
            context.lineWidth = spikeW;
            context.beginPath();
            context.moveTo(cx + cosA * inner, cy + sinA * inner);
            context.lineTo(cx + cosA * (inner + len), cy + sinA * (inner + len));
            context.stroke();
            // white-hot tip on the upper stretch of each spike
            if (sample > 0.18) {
              const tipStart = inner + len * 0.76;
              context.globalAlpha = 0.25 + sample * 0.65;
              context.strokeStyle = `rgba(255, 255, 255, ${0.28 + sample * 0.6})`;
              context.lineWidth = tipW;
              context.beginPath();
              context.moveTo(cx + cosA * tipStart, cy + sinA * tipStart);
              context.lineTo(cx + cosA * (inner + len), cy + sinA * (inner + len));
              context.stroke();
            }
          }
          // neon silhouette — smooth Catmull-Rom curve through the peaks,
          // closed around the full circle, the signature NCS outline
          const pts: Array<[number, number]> = [];
          for (let i = 0; i < barCount; i++) {
            const a = angles[i];
            const r = inner + heights[i] + 1.5;
            pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
          }
          context.globalAlpha = 0.85;
          context.strokeStyle = `rgba(${accentCss}, 0.95)`;
          context.lineWidth = 1.5;
          context.beginPath();
          const n = pts.length;
          const p = (i: number) => pts[((i % n) + n) % n]!;
          context.moveTo(p(0)[0], p(0)[1]);
          for (let i = 0; i < n; i++) {
            const p0 = p(i - 1), p1 = p(i), p2 = p(i + 1), p3 = p(i + 2);
            const cp1x = p1[0] + (p2[0] - p0[0]) / 6;
            const cp1y = p1[1] + (p2[1] - p0[1]) / 6;
            const cp2x = p2[0] - (p3[0] - p1[0]) / 6;
            const cp2y = p2[1] - (p3[1] - p1[1]) / 6;
            context.bezierCurveTo(cp1x, cp1y, cp2x, cp2y, p2[0], p2[1]);
          }
          context.closePath();
          context.stroke();
          // faint boundary ring
          context.globalAlpha = 0.09;
          context.lineWidth = 1;
          context.beginPath();
          context.arc(cx, cy, inner + maxSpike + 6, 0, Math.PI * 2);
          context.stroke();
          context.globalAlpha = 1;
          return;
        }

        if (wantsHalo) {
          const cx = width / 2;
          const cy = height / 2;
          const radius = Math.min(width, height) * 0.31;
          const barCount =
            quality === "efficient" ? 48 : quality === "balanced" ? 72 : 96;
          const step = (Math.PI * 2) / barCount;
          let bass = 0;
          for (let i = 0; i < 10; i++) bass += data[i] ?? 0;
          bass /= 10;
          context.beginPath();
          context.arc(cx, cy, radius * (0.92 + (bass / 255) * 0.14), 0, Math.PI * 2);
          context.globalAlpha = 0.16;
          context.lineWidth = 1.2;
          context.stroke();
          for (let i = 0; i < barCount; i++) {
            const bin = Math.floor(Math.pow(i / barCount, 1.55) * data.length);
            const sample = data[Math.min(bin, data.length - 1)] ?? 0;
            const len = Math.max(2, (sample / 255) * radius * 0.85);
            const angle = i * step - Math.PI / 2;
            const inner = radius;
            const outer = radius + len;
            context.globalAlpha = 0.28 + (sample / 255) * 0.62;
            context.beginPath();
            context.lineWidth = Math.max(2, (Math.PI * radius) / barCount / 2.1);
            context.moveTo(cx + Math.cos(angle) * inner, cy + Math.sin(angle) * inner);
            context.lineTo(cx + Math.cos(angle) * outer, cy + Math.sin(angle) * outer);
            context.stroke();
          }
          // core disc
          context.globalAlpha = 0.2;
          context.beginPath();
          context.arc(cx, cy, radius * 0.66, 0, Math.PI * 2);
          context.fill();
          return;
        }

        // Spectrum (default)
        const barLimit =
          quality === "efficient" ? 24 : quality === "balanced" ? 40 : 52;
        const count = Math.min(barLimit, data.length);
        const gap = 3;
        const bar = Math.max(2, (width - gap * (count - 1)) / count);
        for (let i = 0; i < count; i++) {
          const sample = data[Math.floor((i * data.length) / count)] ?? 0;
          const h = Math.max(2, (sample / 255) * height * 0.9);
          context.globalAlpha = 0.25 + (sample / 255) * 0.65;
          context.beginPath();
          context.roundRect(i * (bar + gap), height - h, bar, h, 2);
          context.fill();
        }
      }
      context.globalAlpha = 1;
    };

    const start = () => {
      analyser = currentAudioAnalyser() ?? analyser;
      cancelAnimationFrame(frame);
      draw();
      if (playing && !reduceMotion && !document.hidden)
        frame = requestAnimationFrame(loop);
    };
    const loop = (timestamp: number) => {
      if (timestamp - lastFrame >= frameInterval) {
        draw();
        lastFrame = timestamp;
      }
      frame = requestAnimationFrame(loop);
    };
    const ready = () => start();
    const onVisibility = () => {
      if (document.hidden) {
        cancelAnimationFrame(frame);
        frame = 0;
      } else {
        start();
      }
    };
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    window.addEventListener("nasheed-analyser-ready", ready);
    document.addEventListener("visibilitychange", onVisibility);
    resize();
    start();
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      window.removeEventListener("nasheed-analyser-ready", ready);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [playing, mode, native, quality]);
  return (
    <canvas
      ref={canvasRef}
      className="audio-visualizer"
      aria-label={
        native
          ? "Live audio visualization"
          : "Audio visualization unavailable in browser preview"
      }
    />
  );
}
