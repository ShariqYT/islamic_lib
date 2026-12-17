"use client";

import { useEffect, useRef } from "react";

/** Animate changes in either direction while exposing the final value to assistive technology. */
export function AnimatedNumber({ value, grouped = false }: { value: number; grouped?: boolean }) {
  const visible = useRef<HTMLSpanElement>(null);
  const current = useRef(value);
  const format = (n: number) => grouped ? Math.round(n).toLocaleString("en") : String(Math.round(n));
  useEffect(() => {
    const element = visible.current;
    if (!element) return;
    const start = current.current;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || start === value) {
      current.current = value;
      element.textContent = format(value);
      return;
    }
    let frame = 0;
    let began: number | undefined;
    const tick = (time: number) => {
      began ??= time;
      const progress = Math.min(1, (time - began) / 380);
      current.current = start + (value - start) * (1 - (1 - progress) ** 3);
      element.textContent = format(current.current);
      if (progress < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [value, grouped]);
  return <><span aria-hidden="true" ref={visible}>{format(value)}</span><span className="visually-hidden">{format(value)}</span></>;
}
