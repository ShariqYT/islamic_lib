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
    // Pre-rendered soft-glow sprites: one 48px radial-gradient disc each.
    // drawImage of a sprite is dramatically cheaper than shadowBlur, which
    // rasterises a shadow per particle per frame.
    const makeSprite = (key: string) => {
      const sprite = document.createElement("canvas");
      sprite.width = 48;
      sprite.height = 48;
      const sctx = sprite.getContext("2d")!;
      const gradient = sctx.createRadialGradient(24, 24, 0, 24, 24, 24);
      gradient.addColorStop(0, `rgba(${key},0.9)`);
      gradient.addColorStop(0.38, `rgba(${key},0.32)`);
      gradient.addColorStop(1, `rgba(${key},0)`);
      sctx.fillStyle = gradient;
      sctx.fillRect(0, 0, 48, 48);
      return sprite;
    };
    const spriteAccent = makeSprite(rgb);
    const spriteWhite = makeSprite(white);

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
        const size = mote.r * (0.75 + glow * 0.55) * (7 + glow * 4);
        ctx.globalAlpha = alpha;
        ctx.drawImage(
          mote.warm ? spriteWhite : spriteAccent,
          x - size / 2,
          y - size / 2,
          size,
          size,
        );
      }
      ctx.globalAlpha = 1;
      if (!reduced && !document.hidden) frame = requestAnimationFrame(draw);
    };

    const onVisibility = () => {
      if (document.hidden) {
        cancelAnimationFrame(frame);
        frame = 0;
      } else if (!reduced) {
        cancelAnimationFrame(frame);
        frame = requestAnimationFrame(draw);
      }
    };
    const observer = new ResizeObserver(() => {
      resize();
      if (reduced) draw();
    });
    observer.observe(canvas);
    document.addEventListener("visibilitychange", onVisibility);
    resize();
    draw();

    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [density]);

  return <canvas ref={canvasRef} className={className} aria-hidden="true" />;
}
