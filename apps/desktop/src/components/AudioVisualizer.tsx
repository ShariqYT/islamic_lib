import { useEffect, useRef } from "react";
import { currentAudioAnalyser } from "../services/audioGraph";

export function AudioVisualizer({
  playing,
  mode,
  native,
}: {
  playing: boolean;
  mode: string;
  native: boolean;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context) return;
    let frame = 0;
    let analyser = currentAudioAnalyser();
    const resize = () => {
      const box = canvas.getBoundingClientRect();
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.round(box.width * ratio));
      canvas.height = Math.max(1, Math.round(box.height * ratio));
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      draw();
    };
    const draw = () => {
      const box = canvas.getBoundingClientRect();
      const width = box.width;
      const height = box.height;
      context.clearRect(0, 0, width, height);
      const style = getComputedStyle(document.documentElement);
      const accent = style.getPropertyValue("--accent").trim() || "#b8a6ff";
      context.strokeStyle = accent;
      context.fillStyle = accent;
      context.globalAlpha = native ? (playing ? 0.78 : 0.2) : 0.4;
      if (analyser && playing && native) {
        const length = mode.toLowerCase().includes("wave")
          ? analyser.fftSize
          : analyser.frequencyBinCount;
        const data = new Uint8Array(length);
        if (mode.toLowerCase().includes("wave"))
          analyser.getByteTimeDomainData(data);
        else analyser.getByteFrequencyData(data);
        if (mode.toLowerCase().includes("wave")) {
          context.beginPath();
          data.forEach((value, index) => {
            const x = (index / (data.length - 1)) * width;
            const y = (value / 255) * height;
            if (index === 0) context.moveTo(x, y);
            else context.lineTo(x, y);
          });
          context.lineWidth = 1.5;
          context.stroke();
        } else {
          const count = Math.min(52, data.length);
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
      } else if (!native) {
        // Static, unmistakably labelled preview texture; it never claims to be audio-reactive.
        const count = Math.min(48, Math.max(18, Math.floor(width / 8)));
        const gap = 3;
        const bar = Math.max(2, (width - gap * (count - 1)) / count);
        for (let i = 0; i < count; i++) {
          const envelope =
            0.16 +
            0.58 * Math.abs(Math.sin(i * 0.37) + 0.25 * Math.sin(i * 0.91));
          const h = height * envelope;
          context.globalAlpha = 0.18 + (i % 5) * 0.035;
          context.beginPath();
          context.roundRect(i * (bar + gap), (height - h) / 2, bar, h, 2);
          context.fill();
        }
      } else {
        context.globalAlpha = 0.25;
        context.lineWidth = 1;
        context.beginPath();
        context.moveTo(0, height / 2);
        context.lineTo(width, height / 2);
        context.stroke();
      }
      context.globalAlpha = 1;
    };
    const start = () => {
      analyser = currentAudioAnalyser();
      cancelAnimationFrame(frame);
      draw();
      if (native && playing && analyser) frame = requestAnimationFrame(loop);
    };
    const loop = () => {
      draw();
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
  }, [playing, mode, native]);
  return (
    <canvas
      ref={canvasRef}
      className="audio-visualizer"
      aria-label={
        native
          ? "Live audio visualization"
          : "Static frontend demonstration visualization"
      }
    />
  );
}
