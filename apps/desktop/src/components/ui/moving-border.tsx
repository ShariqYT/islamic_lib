"use client";

import * as React from "react";
import {
  motion,
  useMotionValue,
  useMotionTemplate,
  useSpring,
} from "framer-motion";
import { cn } from "@/lib/utils";

/** Aceternity-style moving border: a glowing dot that travels around the
 *  border of the element. Use for primary CTAs and the play button. */
export function MovingBorder({
  children,
  borderRadius = "9999px",
  duration = 2000,
  className,
  borderClassName,
}: {
  children: React.ReactNode;
  borderRadius?: string;
  duration?: number;
  className?: string;
  borderClassName?: string;
}) {
  const mouseX = useMotionValue(50);
  const mouseY = useMotionValue(50);
  const springX = useSpring(mouseX, { stiffness: 50, damping: 30 });
  const springY = useSpring(mouseY, { stiffness: 50, damping: 30 });

  const handleMouseMove = ({
    currentTarget,
    clientX,
    clientY,
  }: React.MouseEvent<HTMLDivElement>) => {
    const { left, top, width, height } = currentTarget.getBoundingClientRect();
    mouseX.set(((clientX - left) / width) * 100);
    mouseY.set(((clientY - top) / height) * 100);
  };

  const x = useMotionTemplate`${springX}%`;
  const y = useMotionTemplate`${springY}%`;
  const background = useMotionTemplate`radial-gradient(circle at ${x} ${y}, rgba(255,113,130,0.5), transparent 40%)`;

  return (
    <motion.div
      onMouseMove={handleMouseMove}
      style={{ borderRadius, background }}
      className={cn(
        "relative inline-flex items-center justify-center overflow-hidden border bg-primary text-primary-foreground",
        borderClassName,
        className,
      )}
    >
      <span className="relative z-10">{children}</span>
      <motion.span
        className="pointer-events-none absolute -inset-px"
        style={{ borderRadius }}
        animate={{
          rotate: 360,
        }}
        transition={{ duration, repeat: Infinity, ease: "linear" }}
      >
        <span
          className="absolute block h-3 w-3 rounded-full bg-primary-foreground/80 shadow-[0_0_12px_2px_rgba(255,113,130,0.7)]"
          style={{
            top: "0%",
            left: "50%",
            transform: "translate(-50%, -50%)",
          }}
        />
      </motion.span>
    </motion.div>
  );
}
