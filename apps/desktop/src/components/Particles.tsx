import { useEffect, useRef } from "react";

/** Ambient light-dust — accent-hued motes drifting upward with a soft
 * twinkle. Pure canvas, DPR-aware, pauses offscreen, respects reduced
 * motion (renders one static frame). Sits behind all player chrome. */
export function Particles({
  density = 70,
  className = "",
}: {
  density?: number;
  className?: string;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    let width = 1;
    let height = 1;
    const accent = (() => {
      const raw = getComputedStyle(document.documentElement).getPropertyValue("--accent").trim() || "#b8a6ff";
      const hex = raw.replace("#", "");
      const full = hex.length === 3 ? hex.split("").map((c) => c + c).join("") : hex.slice(0, 6);
      const num = Number.parseInt(full, 16);
      return Number.isFinite(num)
        ? { r: (num >> 16) & 255, g: (num >> 8) & 255, b: num & 255 }
        : { r: 184, g: 166, b: 255 };
    })();
    const rgb = `${accent.r}, ${accent.g}, ${accent.b}`;
    const white = "255, 255, 255";

    const rand = (a: number, b: number) => a + Math.random() * (b - a);
    const motes = Array.from({ length: density }, () => ({
      x: Math.random(),
      y: Math.random(),
      r: rand(0.5, 2.2),
      vy: rand(0.00012, 0.0004),
      sway: rand(0.5, 1.6),
      phase: rand(0, Math.PI * 2),
      twinkle: rand(0.5, 1.5),
      warm: Math.random() < 0.28,
    }));

    const resize = () => {
      const box = canvas.getBoundingClientRect();
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.round(box.width * ratio));
      canvas.height = Math.max(1, Math.round(box.height * ratio));
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      width = box.width;
      height = box.height;
    };

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let frame = 0;
    let t = 0;

    const draw = () => {
      t += 0.016;
      ctx.clearRect(0, 0, width, height);
      for (const mote of motes) {
        if (!reduced) {
          mote.y -= mote.vy;
          if (mote.y < -0.04) {
            mote.y = 1.04;
            mote.x = Math.random();
          }
        }
        const x = (mote.x + Math.sin(t * 0.5 + mote.phase) * 0.018 * mote.sway) * width;
        const y = mote.y * height;
        const glow = 0.5 + 0.5 * Math.sin(t * mote.twinkle + mote.phase);
        const alpha = 0.14 + glow * 0.5;
        ctx.globalAlpha = alpha;
        ctx.shadowBlur = 7 + glow * 9;
        ctx.shadowColor = mote.warm ? `rgba(${white}, 0.9)` : `rgba(${rgb}, 0.9)`;
        ctx.fillStyle = mote.warm ? `rgba(${white}, 0.95)` : `rgba(${rgb}, 0.95)`;
        ctx.beginPath();
        ctx.arc(x, y, mote.r * (0.75 + glow * 0.55), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      ctx.shadowBlur = 0;
      if (!reduced && !document.hidden) frame = requestAnimationFrame(draw);
    };

    const observer = new ResizeObserver(() => {
      resize();
      if (reduced) draw();
    });
    observer.observe(canvas);
    resize();
    draw();

    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, [density]);

  return <canvas ref={canvasRef} className={className} aria-hidden="true" />;
}
