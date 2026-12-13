import { useEffect, useRef } from 'react';
import { currentWebAnalyser } from './audio-effects';
import { readNativeVisualizer, startNativeVisualizer, stopNativeVisualizer } from './native-player';
import type { VisualizerFps, VisualizerMode, VisualizerQuality } from './player-preferences';

type Props = { mode: VisualizerMode; quality: VisualizerQuality; fps: VisualizerFps; playing: boolean; native: boolean; powerMode: 'power-saver' | 'balanced' | 'performance'; nativeCapture?: boolean; onCaptureError?: (message: string) => void };

// Serialize start/stop across player/Zen transitions so an old cleanup cannot stop a new session.
let nativeOperations: Promise<unknown> = Promise.resolve();
function nativeOperation<T>(task: () => Promise<T>): Promise<T> {
  const next = nativeOperations.catch(() => {}).then(task);
  nativeOperations = next;
  return next;
}

/** Visualizes real Web Audio or an explicitly enabled Android playback session. */
export function MobileVisualizer({ mode, quality, fps, playing, native, powerMode, nativeCapture = false, onCaptureError }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const propsRef = useRef({ mode, quality, fps, playing, native, powerMode });
  const nativeData = useRef<{ frequency: Uint8Array<ArrayBuffer>; waveform: Uint8Array<ArrayBuffer> } | null>(null);
  const errorRef = useRef(onCaptureError); errorRef.current = onCaptureError;
  const wakeRef = useRef<() => void>(() => {});
  useEffect(() => { propsRef.current = { mode, quality, fps, playing, native, powerMode }; wakeRef.current(); }, [mode, quality, fps, playing, native, powerMode]);
  useEffect(() => {
    if (!native || !nativeCapture || powerMode === 'power-saver') return;
    let cancelled = false, running = false, timer = 0, generation = 0;
    const poll = async (version: number) => {
      if (cancelled || !running || document.hidden || version !== generation) return;
      try {
        const data = await readNativeVisualizer();
        if (!cancelled && version === generation) { nativeData.current = { frequency: Uint8Array.from(data.frequency), waveform: Uint8Array.from(data.waveform) }; wakeRef.current(); }
      } catch { if (!cancelled && version === generation) { nativeData.current = null; errorRef.current?.('Playback visualization is unavailable on this device.'); } return; }
      if (!cancelled && version === generation) timer = window.setTimeout(() => void poll(version), propsRef.current.playing ? 33 : 250);
    };
    const start = () => {
      const version = ++generation;
      void nativeOperation(() => startNativeVisualizer()).then(() => {
        if (cancelled || version !== generation || document.hidden) return;
        running = true; void poll(version);
      }).catch(() => { if (!cancelled && version === generation) errorRef.current?.('Playback visualization is unavailable on this device.'); });
    };
    const stop = () => {
      generation++; running = false; window.clearTimeout(timer); nativeData.current = null;
      void nativeOperation(() => stopNativeVisualizer()).catch(() => {});
    };
    const visibility = () => { if (document.hidden) stop(); else start(); };
    if (!document.hidden) start();
    document.addEventListener('visibilitychange', visibility);
    return () => { cancelled = true; document.removeEventListener('visibilitychange', visibility); stop(); };
  }, [native, nativeCapture, powerMode]);
  useEffect(() => {
    if (powerMode === 'power-saver') return;
    const canvas = canvasRef.current;
    const context = canvas?.getContext('2d', { alpha: true, desynchronized: true });
    if (!canvas || !context) return;
    let frame = 0, previous = 0, last = 0, width = 1, height = 1, energy = propsRef.current.playing ? 1 : 0;
    let accent = { r: 184, g: 166, b: 255 }, accentHex = '', nebulaAngle = 0, ncsAngle = 0;
    const values = new Float32Array(120);
    let frequencyData: Uint8Array<ArrayBuffer> | null = null;
    let timeData: Uint8Array<ArrayBuffer> | null = null;
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      width = Math.max(1, rect.width); height = Math.max(1, rect.height);
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.round(width * ratio)); canvas.height = Math.max(1, Math.round(height * ratio));
      context.setTransform(ratio, 0, 0, ratio, 0, 0); draw(performance.now());
    };
    const readAccent = () => {
      const value = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim() || '#b8a6ff';
      if (value === accentHex) return;
      accentHex = value;
      const match = value.match(/^#([\da-f]{3}|[\da-f]{6})$/i);
      if (!match) return;
      const hex = match[1]!.length === 3 ? [...match[1]!].map((part) => part + part).join('') : match[1]!;
      const rgb = Number.parseInt(hex, 16); accent = { r: rgb >> 16 & 255, g: rgb >> 8 & 255, b: rgb & 255 };
    };
    readAccent();
    const draw = (now: number) => {
      const p = propsRef.current;
      const dt = previous ? Math.min(0.1, (now - previous) / 1000) : 1 / 60; previous = now;
      const analyser = p.native ? null : currentWebAnalyser();
      if (analyser && p.playing) {
        if (!frequencyData || frequencyData.length !== analyser.frequencyBinCount) frequencyData = new Uint8Array(analyser.frequencyBinCount);
        if (!timeData || timeData.length !== analyser.fftSize) timeData = new Uint8Array(analyser.fftSize);
        analyser.getByteFrequencyData(frequencyData);
        analyser.getByteTimeDomainData(timeData);
      } else if (p.native && p.playing && nativeData.current) { frequencyData = nativeData.current.frequency; timeData = nativeData.current.waveform; }
      else { frequencyData = null; timeData = null; }
      const bass = frequencyData ? frequencyData.slice(1, 12).reduce((sum, value) => sum + value, 0) / (11 * 255) : 0;
      const target = bass;
      energy = reducedMotion ? target : energy + (target - energy) * (1 - Math.exp(-8 * dt));
      if (!p.playing && energy < .004) energy = 0;
      const { r, g, b } = accent;
      context.clearRect(0, 0, width, height);
      context.globalAlpha = 1;
      const bg = context.createRadialGradient(width / 2, height / 2, 0, width / 2, height / 2, Math.max(width, height) * .62);
      bg.addColorStop(0, `rgba(${r},${g},${b},${.05 + energy * .12})`); bg.addColorStop(1, 'rgba(0,0,0,0)');
      context.fillStyle = bg; context.fillRect(0, 0, width, height);
      const quality = p.quality;
      const limit = quality === 'efficient' ? 36 : quality === 'balanced' ? 60 : 84;
      for (let i = 0; i < values.length; i++) {
        const bin = frequencyData ? Math.min(frequencyData.length - 1, Math.floor((i / values.length) ** 2.1 * frequencyData.length * .72)) : 0;
        const targetValue = frequencyData ? (frequencyData[bin] ?? 0) / 255 : 0;
        const previousValue = values[i] ?? 0;
        values[i] = previousValue + (targetValue - previousValue) * (targetValue > previousValue ? .5 : .13);
      }
      context.fillStyle = `rgb(${r},${g},${b})`; context.strokeStyle = `rgb(${r},${g},${b})`;
      context.lineCap = 'round'; context.lineJoin = 'round';
      if (p.mode === 'Waveform') {
        const gradient = context.createLinearGradient(0, 0, width, 0);
        gradient.addColorStop(0, `rgba(${r},${g},${b},.05)`); gradient.addColorStop(.2, `rgba(${r},${g},${b},.95)`); gradient.addColorStop(.8, `rgba(${r},${g},${b},.95)`); gradient.addColorStop(1, `rgba(${r},${g},${b},.05)`);
        context.strokeStyle = gradient; context.lineWidth = 2; context.beginPath();
        const points = quality === 'efficient' ? 72 : quality === 'balanced' ? 120 : 180;
        for (let i = 0; i <= points; i++) {
          const q = i / points;
          const sample = timeData ? (timeData[Math.min(timeData.length - 1, Math.floor(q * timeData.length))] ?? 128) : 128;
          const y = height / 2 + ((sample - 128) / 128) * height * .42;
          if (!i) context.moveTo(0, y); else context.lineTo(q * width, y);
        }
        context.stroke(); context.globalAlpha = .18; context.lineWidth = 7; context.stroke(); context.globalAlpha = 1;
      } else if (p.mode === 'Mirror') {
        const count = Math.min(limit, 72), gap = 3, barWidth = (width - gap * (count - 1)) / count, mid = height / 2;
        for (let i = 0; i < count; i++) {
          const sample = values[Math.floor((i / count) ** 2.1 * 86)] ?? .1, h = Math.max(2, sample * mid * .88);
          context.globalAlpha = .35 + sample * .58; context.beginPath(); context.roundRect(i * (barWidth + gap), mid - h, barWidth, h * 2, 3); context.fill();
        }
        context.globalAlpha = 1;
      } else if (p.mode === 'Halo' || p.mode === 'NCS') {
        const cx = width / 2, cy = height / 2, minDim = Math.min(width, height), count = p.mode === 'NCS' ? limit * 2 : Math.min(limit, 68);
        const base = minDim * (p.mode === 'NCS' ? .19 : .25);
        if (p.mode === 'NCS') ncsAngle += .003 + energy * .002; else nebulaAngle += .006 + energy * .012;
        context.beginPath(); context.arc(cx, cy, base, 0, Math.PI * 2); context.lineWidth = p.mode === 'NCS' ? 2 : 1;
        context.globalAlpha = .38 + energy * .36; context.stroke();
        for (let i = 0; i < count; i++) {
          const sample = values[Math.floor(i / count * 100)] ?? .12;
          const angle = i / count * Math.PI * 2 + (p.mode === 'NCS' ? ncsAngle : 0);
          const inner = p.mode === 'NCS' ? base * .98 : base * (.76 + (i % 3) * .08);
          const outer = inner + sample * minDim * (p.mode === 'NCS' ? .23 : .18);
          context.globalAlpha = .2 + sample * .7; context.lineWidth = p.mode === 'NCS' ? 1.5 : 2;
          context.beginPath(); context.moveTo(cx + Math.cos(angle) * inner, cy + Math.sin(angle) * inner); context.lineTo(cx + Math.cos(angle) * outer, cy + Math.sin(angle) * outer); context.stroke();
        }
        context.globalAlpha = 1;
        const glow = context.createRadialGradient(cx, cy, base * .15, cx, cy, base * 2.5);
        glow.addColorStop(0, `rgba(${r},${g},${b},.2)`); glow.addColorStop(1, `rgba(${r},${g},${b},0)`);
        context.fillStyle = glow; context.fillRect(0, 0, width, height);
      } else if (p.mode === 'Nebula') {
        const cx = width / 2, cy = height / 2, reach = Math.min(width, height) * .45;
        nebulaAngle += .003 + energy * .012;
        const count = quality === 'efficient' ? 36 : quality === 'balanced' ? 60 : 84;
        for (let i = 0; i < count; i++) {
          const q = i / count, sample = values[Math.floor(q * 90)] ?? .1;
          const angle = i * 2.399963 + nebulaAngle, orbit = (.15 + q * .82) * reach * (1 + sample * .28);
          const x = cx + Math.cos(angle) * orbit, y = cy + Math.sin(angle) * orbit;
          const radius = 1 + sample * 3.5, glow = context.createRadialGradient(x, y, 0, x, y, radius * 4);
          glow.addColorStop(0, `rgba(${r},${g},${b},${.38 + sample * .5})`); glow.addColorStop(1, `rgba(${r},${g},${b},0)`);
          context.fillStyle = glow; context.beginPath(); context.arc(x, y, radius * 4, 0, Math.PI * 2); context.fill();
        }
      } else {
        const count = Math.min(limit, 84), gap = 3, barWidth = (width - gap * (count - 1)) / count, base = height * .9;
        for (let i = 0; i < count; i++) {
          const q = i / count, sample = values[Math.floor(q ** 2.1 * 86)] ?? .1;
          const h = Math.max(2, sample * height * .72); context.globalAlpha = .28 + sample * .68;
          context.beginPath(); context.roundRect(i * (barWidth + gap), base - h, barWidth, h, 4); context.fill();
        }
        context.globalAlpha = 1;
      }
    };
    const step = (now: number) => {
      frame = 0;
      const p = propsRef.current;
      const interval = p.powerMode === 'balanced' ? Math.max(1000 / 30, p.fps === 'auto' ? 0 : 1000 / p.fps) : p.fps === 'auto' ? 0 : 1000 / p.fps;
      if (!last || !interval || now - last >= interval - 2) { draw(now); last = now; }
      const settled = !p.playing && energy < .005 && values.every((value) => value < .005);
      if (!settled && (!p.native || nativeData.current) && !document.hidden && !reducedMotion) frame = requestAnimationFrame(step);
    };
    const wake = () => {
      if (reducedMotion) { draw(performance.now()); return; }
      if (!frame && !document.hidden) frame = requestAnimationFrame(step);
    };
    const accentObserver = new MutationObserver(readAccent);
    accentObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['style'] });
    wakeRef.current = wake;
    const observer = new ResizeObserver(resize);
    observer.observe(canvas); document.addEventListener('visibilitychange', wake); resize(); wake();
    return () => { wakeRef.current = () => {}; cancelAnimationFrame(frame); observer.disconnect(); accentObserver.disconnect(); document.removeEventListener('visibilitychange', wake); };
  }, [powerMode]);
  return <canvas className="mobile-visualizer" ref={canvasRef} aria-label={native && !nativeCapture ? "Audio visualization not enabled" : "Audio-reactive playback visualizer"} />;
}
