"use client";

import { cn } from "@/lib/utils";

/** Aceternity-style spotlight: a soft conical glow that fades in on mount.
 *  Use as an absolutely-positioned background layer inside a relative parent. */
export function Spotlight({
  className,
  fill = "white",
}: {
  className?: string;
  fill?: string;
}) {
  return (
    <svg
      className={cn(
        "pointer-events-none absolute inset-0 h-full w-full animate-spotlight",
        className,
      )}
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 1024 1024"
      fill="none"
    >
      <ellipse
        cx="512"
        cy="512"
        rx="400"
        ry="500"
        fill={fill}
        fillOpacity="0.12"
      />
    </svg>
  );
}
