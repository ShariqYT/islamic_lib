"use client";

import * as React from "react";
import { motion, useMotionValue, useSpring } from "framer-motion";
import { cn } from "@/lib/utils";

/** Watermelon-style magnetic button: the element softly follows the cursor
 *  within a radius, then springs back. Great for primary actions and icons. */
export function MagneticButton({
  children,
  strength = 0.35,
  className,
  onClick,
  title,
  "aria-label": ariaLabel,
}: {
  children: React.ReactNode;
  strength?: number;
  className?: string;
  onClick?: () => void;
  title?: string;
  "aria-label"?: string;
}) {
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const springX = useSpring(x, { stiffness: 300, damping: 18 });
  const springY = useSpring(y, { stiffness: 300, damping: 18 });

  function handleMouseMove({
    currentTarget,
    clientX,
    clientY,
  }: React.MouseEvent<HTMLButtonElement>) {
    const { left, top } = currentTarget.getBoundingClientRect();
    x.set((clientX - left - currentTarget.offsetWidth / 2) * strength);
    y.set((clientY - top - currentTarget.offsetHeight / 2) * strength);
  }

  function handleMouseLeave() {
    x.set(0);
    y.set(0);
  }

  return (
    <motion.button
      style={{ x: springX, y: springY }}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      onClick={onClick}
      title={title}
      aria-label={ariaLabel}
      className={cn("inline-flex items-center justify-center", className)}
    >
      {children}
    </motion.button>
  );
}
