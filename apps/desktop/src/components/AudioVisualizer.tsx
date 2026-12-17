import { effectiveRenderProfile } from "../lib/renderProfile";
import { frequencyBandLevel, smoothVisualizerValue, visualizerBarCount } from "../lib/visualizerMath";
import { useEffect, useRef } from "react";
import { currentAudioAnalyser } from "../services/audioGraph";
import { detectRefreshRate, getRefreshRate } from "../lib/refreshRate";
import { usePlayer } from "../stores/player";
import type { VisualizerFps } from "../types";

/**
 * Canvas visualizer for the loopback audio analyser.
 * Modes: Spectrum, Mirror and Waveform.
 *
 * Motion design:
 * - Play/pause is smoothed by an energy envelope (exponential easing) so the
 *   spectrum breathes up on play and settles down on pause instead of
 *   snapping; the loop sleeps entirely once settled while paused.
 * - Switching modes crossfades (snapshot of the outgoing scene dissolves
 *   under the new one) with a subtle canvas scale pulse.
 * - The accent colour is cached; analyser buffers are reused; rendering pauses while the page is hidden.
 * - Bar-based modes spread bins logarithmically across the audible range
 *   and run every bar through a fast-attack / slow-release envelope, so
 *   the spectrum breathes instead of snapping frame-to-frame.
 */
export function AudioVisualizer({
  playing,
  mode,
  native,
  quality,
  fps,
}: {
  playing: boolean;
  mode: string;
  native: boolean;
  quality: "efficient" | "balanced" | "high";
  /** "auto" matches the monitor's refresh rate; a number caps at that fps. */
  fps: VisualizerFps;
}) {
  const powerMode = usePlayer((s) => s.powerMode);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const paramsRef = useRef({ playing, mode, native, quality, fps, powerMode });
  const envelopeRef = useRef({ mode });
  const handleRef = useRef<{
    canvas: HTMLCanvasElement;
    wake: () => void;
    snapshot: () => void;
    resize: () => void;
  } | null>(null);

  // After every render: sync params, detect a mode change (crossfade), and
  // make sure the render loop is awake. Runs after the mount effect below.
  useEffect(() => {
    const prevMode = envelopeRef.current.mode;
    const powerChanged = paramsRef.current.powerMode !== powerMode;
    if (prevMode !== mode && handleRef.current && powerMode !== "power-saver") {
      handleRef.current.snapshot();
    }
    envelopeRef.current.mode = mode;
    paramsRef.current = { playing, mode, native, quality, fps, powerMode };
    if (powerChanged) handleRef.current?.resize();
    handleRef.current?.wake();
  });

  useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context) return;

    let frame = 0;
    let lastFrame = 0;
    let lastDrawTime = 0;
    let viewWidth = 1;
    let viewHeight = 1;
    let accentCache = { r: 184, g: 166, b: 255 };
    let accentCacheAt = 0;
    // Smoothed playback energy: 1 = fully playing, 0 = settled idle.
    let energy = paramsRef.current.playing ? 1 : 0;
    // Crossfade state for mode switches.
    let transitionSnapshot: HTMLCanvasElement | null = null;
    let transitionStartedAt = Number.NEGATIVE_INFINITY;
    // Exponential attack/release — smooth but responsive.
    const ENERGY_RATE = 2.7;
    const TRANSITION_MS = 380;

    let freqBuf: Uint8Array<ArrayBuffer> | null = null;
    let timeBuf: Uint8Array<ArrayBuffer> | null = null;
    let analyser = currentAudioAnalyser();
    detectRefreshRate();
    const reduceMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    // Beat envelope: instantaneous bass vs its rolling average — pumps the
    // spectrum on kicks instead of merely shadowing the smoothed FFT.
    let beatEnv = 0;
    let bassAvg = 0.25;
    // Bar envelopes persist across frames: fast attack, slow release.
    const smoothedBars = new Float32Array(256);
    let smoothingDt = 1 / 60;
    let lastMode = paramsRef.current.mode;
    const smoothBar = (slot: number, target: number) => {
      const previous = smoothedBars[slot] ?? 0;
      const next = smoothVisualizerValue(previous, target, smoothingDt);
      smoothedBars[slot] = next;
      return next;
    };
    const demoFrequency = new Uint8Array(96);
    const demoWaveform = new Uint8Array(1024);
    const BEAT_DECAY = 3.4;
    const dtBeat = (dtSeconds: number) => {
      beatEnv *= Math.exp(-dtSeconds * BEAT_DECAY);
    };
    const updateBeat = (bass: number, dtSeconds: number) => {
      bassAvg += (bass - bassAvg) * 0.045;
      const reference = Math.max(0.06, bassAvg * 1.28);
      const kick = Math.max(0, bass - reference);
      beatEnv = Math.max(beatEnv * Math.exp(-dtSeconds * BEAT_DECAY), Math.min(1, kick * 2.4));
    };
    const bassOf = (buf: Uint8Array) => {
      const end = Math.min(10, buf.length);
      let sum = 0;
      for (let i = 1; i < end; i++) sum += buf[i] ?? 0;
      return sum / ((end - 1) * 255);
    };

    const accentRgb = () => {
      const now = performance.now();
      if (now - accentCacheAt < 500) return accentCache;
      const style = getComputedStyle(document.documentElement);
      const accent =
        style.getPropertyValue("--accent").trim() || "#b8a6ff";
      const hex = accent.replace("#", "");
      if (hex.length === 3) {
        accentCache = {
          r: parseInt(hex[0]! + hex[0]!, 16),
          g: parseInt(hex[1]! + hex[1]!, 16),
          b: parseInt(hex[2]! + hex[2]!, 16),
        };
        accentCacheAt = now;
        return accentCache;
      }
      const num = Number.parseInt(hex.slice(0, 6), 16);
      accentCache = Number.isFinite(num)
        ? { r: (num >> 16) & 255, g: (num >> 8) & 255, b: num & 255 }
        : { r: 184, g: 166, b: 255 };
      accentCacheAt = now;
      return accentCache;
    };

    const resize = () => {
      const box = canvas.getBoundingClientRect();
      const ratio = effectiveRenderProfile(paramsRef.current.powerMode, paramsRef.current.quality, paramsRef.current.fps, getRefreshRate(), window.devicePixelRatio || 1).pixelRatio;
      // Layout dimensions ignore the stage's opening transform. Measuring the
      // scaled bounding box would permanently leave the canvas at icon size.
      const cssWidth = Math.max(1, canvas.clientWidth || box.width);
      const cssHeight = Math.max(1, canvas.clientHeight || box.height);
      canvas.width = Math.max(1, Math.round(cssWidth * ratio));
      canvas.height = Math.max(1, Math.round(cssHeight * ratio));
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      viewWidth = cssWidth;
      viewHeight = cssHeight;
      drawFrame();
    };

    const snapshotCanvas = () => {
      if (!transitionSnapshot) {
        transitionSnapshot = document.createElement("canvas");
      }
      if (
        transitionSnapshot.width !== canvas.width ||
        transitionSnapshot.height !== canvas.height
      ) {
        transitionSnapshot.width = canvas.width;
        transitionSnapshot.height = canvas.height;
      }
      const snapContext = transitionSnapshot.getContext("2d");
      if (snapContext) snapContext.drawImage(canvas, 0, 0);
      transitionStartedAt = performance.now();
      // subtle scale pulse on the visible canvas
      canvas.style.transition = "none";
      canvas.style.transform = "scale(0.955)";
      requestAnimationFrame(() => {
        canvas.style.transition =
          "transform 480ms cubic-bezier(0.22, 0.9, 0.28, 1)";
        canvas.style.transform = "scale(1)";
      });
    };

    const drawFrame = () => {
      const p = paramsRef.current;
      const now = performance.now();
      const dt =
        lastDrawTime > 0
          ? Math.min(0.1, (now - lastDrawTime) / 1000)
          : 1 / 60;
      lastDrawTime = now;
      smoothingDt = dt;
      if (lastMode !== p.mode) { smoothedBars.fill(0); lastMode = p.mode; }

      // ease energy toward the playback target
      const target = p.playing ? 1 : 0;
      if (reduceMotion) {
        energy = target;
      } else {
        energy += (target - energy) * (1 - Math.exp(-ENERGY_RATE * dt));
        if (Math.abs(target - energy) < 0.004) energy = target;
      }

      const width = viewWidth;
      const height = viewHeight;
      context.clearRect(0, 0, width, height);
      const accent = accentRgb();
      context.fillStyle = `rgb(${accent.r}, ${accent.g}, ${accent.b})`;
      context.strokeStyle = `rgb(${accent.r}, ${accent.g}, ${accent.b})`;
      context.globalAlpha = p.native ? 0.22 + 0.58 * energy : 0.85;

      // Browsers have no loopback analyser — synthesize a musical
      // pseudo-spectrum so the visualizer is alive everywhere.
      const t = now / 1000;
      const synth = (count: number) => {
        const arr = demoFrequency;
        for (let i = 0; i < count; i++) {
          const q = i / count;
          const envelope = Math.max(0.3, 1 - Math.abs(q - 0.42) * 1.25);
          const wave =
            Math.sin(t * 2.4 + i * 0.38) * 0.55 +
            Math.sin(t * 3.9 + i * 0.15 + 1.7) * 0.3 +
            Math.sin(t * 1.2 + i * 1.02 + 4.2) * 0.18;
          const shaped = Math.max(
            10,
            Math.min(255, (118 + wave * 138) * envelope),
          );
          const idle = 15 + Math.sin(t * 1.5 + i * 0.22) * 6;
          arr[i] = Math.round(idle + (shaped - idle) * energy);
        }
        return arr;
      };
      const synthWave = (count: number) => {
        const arr = demoWaveform;
        for (let i = 0; i < count; i++) {
          const q = i / count;
          const amp = 84 * (0.6 + 0.4 * Math.sin(t * 1.9 + 0.6));
          const shaped =
            128 +
            Math.sin(q * 24 + t * 5.4) * amp * Math.sin(q * Math.PI + t * 0.7);
          const idle = 128 + Math.sin(q * 5 + t * 1.25) * 3.5;
          arr[i] = Math.round(
            Math.max(0, Math.min(255, idle + (shaped - idle) * energy)),
          );
        }
        return arr;
      };

      const normalized = p.mode.toLowerCase();
      const wantsWave = normalized.includes("wave");
      const wantsMirror = normalized.includes("mirror");

      const liveAnalyser = currentAudioAnalyser() ?? analyser;
      if (liveAnalyser) analyser = liveAnalyser;
      const live = Boolean(analyser);
      const data = (() => {
        if (wantsWave) {
          if (live && analyser) {
            if (!timeBuf || timeBuf.length !== analyser.fftSize)
              timeBuf = new Uint8Array(analyser.fftSize);
            analyser.getByteTimeDomainData(timeBuf);
            let peakDev = 0;
            for (let i = 0; i < timeBuf.length; i += 4) {
              const d = Math.abs((timeBuf[i] ?? 128) - 128);
              if (d > peakDev) peakDev = d;
            }
            // A quiet live signal is silence, not a reason to invent activity.
            if (p.playing && peakDev < 2) dtBeat(dt);
            // beat reference still comes from the frequency bins
            if (!freqBuf || freqBuf.length !== analyser.frequencyBinCount)
              freqBuf = new Uint8Array(analyser.frequencyBinCount);
            analyser.getByteFrequencyData(freqBuf);
            updateBeat(bassOf(freqBuf), dt);
            const mix = energy * (1.6 + beatEnv * 0.28);
            for (let i = 0; i < timeBuf.length; i++)
              timeBuf[i] = Math.max(0, Math.min(255, Math.round(128 + (timeBuf[i] - 128) * mix)));
            return timeBuf;
          }
          dtBeat(dt);
          return synthWave(1024);
        }
        if (live && analyser) {
          if (!freqBuf || freqBuf.length !== analyser.frequencyBinCount)
            freqBuf = new Uint8Array(analyser.frequencyBinCount);
          analyser.getByteFrequencyData(freqBuf);
          let maxVal = 0;
          const scanLen = Math.min(96, freqBuf.length);
          for (let i = 0; i < scanLen; i++) {
            const v = freqBuf[i] ?? 0;
            if (v > maxVal) maxVal = v;
          }
          if (p.playing && maxVal < 3) dtBeat(dt);
          updateBeat(bassOf(freqBuf), dt);
          const gain = energy * (1 + beatEnv * 0.32);
          for (let i = 0; i < freqBuf.length; i++)
            freqBuf[i] = Math.min(255, Math.round(freqBuf[i] * gain));
          return freqBuf;
        }
        dtBeat(dt);
        return synth(96);
      })();

      const quality = effectiveRenderProfile(p.powerMode, p.quality, p.fps, getRefreshRate(), window.devicePixelRatio || 1).quality;

      {
        if (wantsWave) {
          const gradient = context.createLinearGradient(0, 0, width, 0);
          gradient.addColorStop(0, `rgba(${accent.r}, ${accent.g}, ${accent.b}, 0.08)`);
          gradient.addColorStop(0.16, `rgba(${accent.r}, ${accent.g}, ${accent.b}, 0.95)`);
          gradient.addColorStop(0.84, `rgba(${accent.r}, ${accent.g}, ${accent.b}, 0.95)`);
          gradient.addColorStop(1, `rgba(${accent.r}, ${accent.g}, ${accent.b}, 0.08)`);
          context.strokeStyle = gradient;
          context.lineCap = "round";
          context.lineJoin = "round";
          context.beginPath();
          // Preserve peaks while limiting work to the available canvas width.
          const points = Math.max(2, Math.min(data.length, Math.ceil(width)));
          for (let i = 0; i < points; i++) {
            const from = Math.floor(i * data.length / points);
            const to = Math.max(from + 1, Math.floor((i + 1) * data.length / points));
            let value = 128;
            for (let j = from; j < to; j++) {
              if (Math.abs((data[j] ?? 128) - 128) > Math.abs(value - 128)) value = data[j]!;
            }
            const x = i / (points - 1) * width;
            const y = height / 2 + (value - 128) / 128 * height * .45;
            if (i === 0) context.moveTo(x, y); else context.lineTo(x, y);
          }
          context.lineWidth = 1.75;
          context.stroke();
          context.globalAlpha = 0.22;
          context.lineWidth = 6;
          context.stroke();
          context.globalAlpha = 1;
        } else if (wantsMirror) {
          const barLimit =
            quality === "efficient" ? 28 : quality === "balanced" ? 44 : 56;
          const count = visualizerBarCount(width, barLimit, Math.floor(data.length / 2));
          const gap = 3;
          const bar = Math.max(2, (width - gap * (count - 1)) / count);
          const mid = height / 2;
          const fill = context.createLinearGradient(0, 0, 0, height);
          fill.addColorStop(0, `rgba(${accent.r}, ${accent.g}, ${accent.b}, .95)`);
          fill.addColorStop(.5, `rgba(${accent.r}, ${accent.g}, ${accent.b}, .42)`);
          fill.addColorStop(1, `rgba(${accent.r}, ${accent.g}, ${accent.b}, .95)`);
          context.fillStyle = fill;
          for (let i = 0; i < count; i++) {
            const raw = Math.pow(frequencyBandLevel(data, i, count), .72);
            const sample = smoothBar(i, raw);
            const h = Math.max(2, sample * mid * 0.92);
            context.globalAlpha = 0.3 + sample * 0.6;
            context.beginPath();
            context.roundRect(i * (bar + gap), mid - h, bar, h * 2, 2);
            context.fill();
          }
          context.globalAlpha = 1;
        } else {
          const barLimit =
            quality === "efficient" ? 24 : quality === "balanced" ? 40 : 52;
          const count = visualizerBarCount(width, barLimit, data.length);
          const gap = 3;
          const bar = Math.max(2, (width - gap * (count - 1)) / count);
          const fill = context.createLinearGradient(0, 0, 0, height);
          fill.addColorStop(0, `rgba(${accent.r}, ${accent.g}, ${accent.b}, .95)`);
          fill.addColorStop(1, `rgba(${accent.r}, ${accent.g}, ${accent.b}, .35)`);
          context.fillStyle = fill;
          for (let i = 0; i < count; i++) {
            const raw = Math.pow(frequencyBandLevel(data, i, count), .72);
            const sample = smoothBar(i, raw);
            const h = Math.max(2, sample * height * 0.9);
            context.globalAlpha = 0.25 + sample * 0.65;
            context.beginPath();
            context.roundRect(i * (bar + gap), height - h, bar, h, 2);
            context.fill();
          }
          context.globalAlpha = 1;
        }
      }

      // crossfade: dissolve the outgoing scene on top of the incoming one
      const transT = (now - transitionStartedAt) / TRANSITION_MS;
      if (transitionSnapshot && transT < 1) {
        const clamped = Math.max(0, Math.min(1, transT));
        const ease = 1 - Math.pow(1 - clamped, 3);
        context.save();
        context.setTransform(1, 0, 0, 1, 0, 0);
        context.globalAlpha = (1 - ease) * 0.92;
        context.drawImage(transitionSnapshot, 0, 0);
        context.restore();
        context.globalAlpha = 1;
      }
      context.globalAlpha = 1;
    };

    // Effective fps: explicit cap, or the detected monitor rate when "auto".
    const fpsCap = (): number => {
      const { powerMode, quality, fps } = paramsRef.current;
      if (fps === "auto" && getRefreshRate() === null && powerMode !== "power-saver") detectRefreshRate();
      return effectiveRenderProfile(powerMode, quality, fps, getRefreshRate(), window.devicePixelRatio || 1).fps || 1;
    };
    const intervalFor = () => 1000 / fpsCap();

    const frameStep = (timestamp: number) => {
      frame = 0;
      if (paramsRef.current.powerMode === "power-saver") {
        drawFrame();
        return;
      }
      const interval = intervalFor();
      // rAF timestamps jitter by a millisecond or two on a steady vsync —
      // a bare >= threshold would skip every other beat and halve the fps.
      const tolerance = Math.min(4, interval / 3);
      if (timestamp - lastFrame >= interval - tolerance) {
        drawFrame();
        lastFrame = timestamp;
      }
      const p = paramsRef.current;
      const now = performance.now();
      const transitioning =
        transitionSnapshot !== null &&
        now - transitionStartedAt < TRANSITION_MS;
      const settled = !p.playing && energy <= 0.004 && !transitioning;
      if (!settled && !document.hidden) frame = requestAnimationFrame(frameStep);
    };

    const wake = () => {
      if (reduceMotion || paramsRef.current.powerMode === "power-saver") {
        drawFrame();
        return;
      }
      if (frame || document.hidden) return;
      lastDrawTime = performance.now();
      lastFrame = 0;
      frame = requestAnimationFrame(frameStep);
    };

    const onVisibility = () => {
      if (document.hidden) {
        cancelAnimationFrame(frame);
        frame = 0;
      } else {
        wake();
      }
    };
    const ready = () => {
      analyser = currentAudioAnalyser() ?? analyser;
      wake();
    };

    handleRef.current = { canvas, wake, snapshot: snapshotCanvas, resize };
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    window.addEventListener("nasheed-analyser-ready", ready);
    document.addEventListener("visibilitychange", onVisibility);
    resize();
    wake();

    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      window.removeEventListener("nasheed-analyser-ready", ready);
      document.removeEventListener("visibilitychange", onVisibility);
      handleRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className="audio-visualizer"
      aria-label={
        native
          ? "Live audio visualization"
          : "Audio visualization is available in the installed desktop app"
      }
    />
  );
}
