"use client";

import * as React from "react";
import { motion, useMotionTemplate, useMotionValue, useSpring } from "framer-motion";
import { cn } from "@/lib/utils";

/** Aceternity-style 3D tilt card. Tilts toward the cursor on hover with a
 *  subtle perspective glow — ideal for track tiles and spotlight cards. */
export function Card3D({
  children,
  className,
  intensity = 12,
}: {
  children: React.ReactNode;
  className?: string;
  intensity?: number;
}) {
  const mouseX = useMotionValue(50);
  const mouseY = useMotionValue(50);
  const rotateX = useSpring(useMotionValue(0), { stiffness: 200, damping: 20 });
  const rotateY = useSpring(useMotionValue(0), { stiffness: 200, damping: 20 });
  const transformX = useMotionTemplate`rotateX(${rotateX}deg) rotateY(${rotateY}deg)`;
  const glow = useMotionTemplate`radial-gradient(400px circle at ${mouseX}% ${mouseY}%, rgba(255,113,130,0.16), transparent 45%)`;

  function handleMouseMove({
    currentTarget,
    clientX,
    clientY,
  }: React.MouseEvent<HTMLDivElement>) {
    const { left, top, width, height } = currentTarget.getBoundingClientRect();
    mouseX.set(((clientX - left) / width) * 100);
    mouseY.set(((clientY - top) / height) * 100);
    rotateX.set(((clientY - top) / height - 0.5) * -intensity);
    rotateY.set(((clientX - left) / width - 0.5) * intensity);
  }

  function handleMouseLeave() {
    rotateX.set(0);
    rotateY.set(0);
    mouseX.set(50);
    mouseY.set(50);
  }

  return (
    <motion.div
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      style={{ transform: transformX, transformStyle: "preserve-3d" }}
      className={cn("group/card relative [perspective:1000px]", className)}
    >
      <motion.div
        style={{ background: glow }}
        className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-300 group-hover/card:opacity-100"
      />
      <div style={{ transform: "translateZ(0)" }}>{children}</div>
    </motion.div>
  );
}
