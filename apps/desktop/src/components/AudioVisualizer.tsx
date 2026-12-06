import { useEffect, useRef } from "react";
import { currentAudioAnalyser } from "../services/audioGraph";

/**
 * Canvas visualizer for the loopback audio analyser.
 * Modes: Spectrum, Waveform, Mirror (symmetric bars), Halo (radial ring),
 *        Nebula (golden-angle orbit of frequency-reactive light motes).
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
    let nebulaAngle = 0;

    const resize = () => {
      const box = canvas.getBoundingClientRect();
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.round(box.width * ratio));
      canvas.height = Math.max(1, Math.round(box.height * ratio));
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      draw();
    };

    const accentRgb = () => {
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
      return Number.isFinite(num)
        ? { r: (num >> 16) & 255, g: (num >> 8) & 255, b: num & 255 }
        : { r: 184, g: 166, b: 255 };
    };

    const draw = () => {
      const box = canvas.getBoundingClientRect();
      const width = box.width;
      const height = box.height;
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
            const d = new Uint8Array(analyser.fftSize);
            analyser.getByteTimeDomainData(d);
            return d;
          }
          return synthWave(1024);
        }
        if (live && analyser) {
          const d = new Uint8Array(analyser.frequencyBinCount);
          analyser.getByteFrequencyData(d);
          return d;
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
          const bass = data.slice(0, 8).reduce((a, b) => a + b, 0) / 8 / 255;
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
            context.globalAlpha = 0.3 + sample * 0.7;
            context.shadowBlur = 6 + sample * 16;
            context.shadowColor = `rgba(${accent.r}, ${accent.g}, ${accent.b}, 0.95)`;
            context.beginPath();
            context.arc(x, y, radius, 0, Math.PI * 2);
            context.fill();
          }
          context.shadowBlur = 0;
          return;
        }

        if (wantsHalo) {
          const cx = width / 2;
          const cy = height / 2;
          const radius = Math.min(width, height) * 0.31;
          const barCount =
            quality === "efficient" ? 48 : quality === "balanced" ? 72 : 96;
          const step = (Math.PI * 2) / barCount;
          const bass = data.slice(0, 10).reduce((a, b) => a + b, 0) / 10;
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
      analyser = currentAudioAnalyser();
      cancelAnimationFrame(frame);
      draw();
      if (native && playing && analyser && !reduceMotion)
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
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    window.addEventListener("nasheed-analyser-ready", ready);
    resize();
    start();
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      window.removeEventListener("nasheed-analyser-ready", ready);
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
