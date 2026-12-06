"use client";

import * as React from "react";
import { motion, useMotionTemplate, useMotionValue, useSpring } from "framer-motion";
import { cn } from "@/lib/utils";

/** Aceternity-style background beams: drifting, light-weight gradient lines
 *  that add depth behind hero content. Pure motion + SVG, no extra deps. */
export function BackgroundBeams({ className }: { className?: string }) {
  const mouseX = useMotionValue(0);
  const mouseY = useMotionValue(0);
  const springX = useSpring(mouseX, { stiffness: 50, damping: 20 });
  const springY = useSpring(mouseY, { stiffness: 50, damping: 20 });
  const transformX = useMotionTemplate`translateX(${springX}px)`;
  const transformY = useMotionTemplate`translateY(${springY}px)`;

  function handleMouseMove({
    clientX,
    clientY,
  }: React.MouseEvent<HTMLDivElement>) {
    mouseX.set(clientX - window.innerWidth / 2);
    mouseY.set(clientY - window.innerHeight / 2);
  }

  const beams = [
    { fill: "url(#beam-1)", width: 220, height: 2, x: 80, y: 120, rotate: -12, opacity: 0.5 },
    { fill: "url(#beam-2)", width: 320, height: 2, x: 200, y: 280, rotate: 8, opacity: 0.4 },
    { fill: "url(#beam-3)", width: 180, height: 2, x: 380, y: 180, rotate: -6, opacity: 0.45 },
    { fill: "url(#beam-1)", width: 260, height: 2, x: 520, y: 320, rotate: 14, opacity: 0.35 },
    { fill: "url(#beam-2)", width: 200, height: 2, x: 680, y: 200, rotate: -10, opacity: 0.4 },
    { fill: "url(#beam-3)", width: 280, height: 2, x: 120, y: 420, rotate: 6, opacity: 0.3 },
  ];

  return (
    <div
      onMouseMove={handleMouseMove}
      className={cn(
        "pointer-events-none absolute inset-0 overflow-hidden",
        className,
      )}
    >
      <motion.div
        style={{ transform: `${transformX} ${transformY}`, opacity: 0.7 }}
        className="absolute inset-0"
      >
        <svg
          className="h-full w-full"
          viewBox="0 0 800 600"
          preserveAspectRatio="xMidYMid slice"
          fill="none"
        >
          <defs>
            <linearGradient id="beam-1" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#ff7182" stopOpacity="0" />
              <stop offset="50%" stopColor="#ff7182" stopOpacity="0.6" />
              <stop offset="100%" stopColor="#ff7182" stopOpacity="0" />
            </linearGradient>
            <linearGradient id="beam-2" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#b8a6ff" stopOpacity="0" />
              <stop offset="50%" stopColor="#b8a6ff" stopOpacity="0.5" />
              <stop offset="100%" stopColor="#b8a6ff" stopOpacity="0" />
            </linearGradient>
            <linearGradient id="beam-3" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#8dd6c7" stopOpacity="0" />
              <stop offset="50%" stopColor="#8dd6c7" stopOpacity="0.5" />
              <stop offset="100%" stopColor="#8dd6c7" stopOpacity="0" />
            </linearGradient>
          </defs>
          {beams.map((beam, i) => (
            <motion.rect
              key={i}
              x={beam.x}
              y={beam.y}
              width={beam.width}
              height={beam.height}
              rx={1}
              fill={beam.fill}
              opacity={beam.opacity}
              style={{ rotate: `${beam.rotate}deg` }}
              animate={{
                x: [beam.x, beam.x + 40, beam.x],
                opacity: [beam.opacity, beam.opacity * 1.4, beam.opacity],
              }}
              transition={{
                duration: 6 + i,
                repeat: Infinity,
                ease: "easeInOut",
                delay: i * 0.4,
              }}
            />
          ))}
        </svg>
      </motion.div>
    </div>
  );
}
