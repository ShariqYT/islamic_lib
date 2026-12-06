"use client";

import * as React from "react";
import { AnimatePresence, motion, useMotionValue, useSpring } from "framer-motion";
import { cn } from "@/lib/utils";

/** Watermelon-style glass dock: a translucent container whose active
 *  indicator slides to the active item. Use for icon navigation rails. */
export function GlassDock({
  items,
  active,
  onSelect,
  className,
}: {
  items: { id: string; label: string; icon: React.ReactNode }[];
  active: string;
  onSelect: (id: string) => void;
  className?: string;
}) {
  const activeIndex = items.findIndex((item) => item.id === active);
  const indicatorX = useMotionValue(activeIndex * 44);
  const indicatorY = useMotionValue(0);
  const springX = useSpring(indicatorX, { stiffness: 320, damping: 28 });
  const springY = useSpring(indicatorY, { stiffness: 320, damping: 28 });

  React.useEffect(() => {
    const i = items.findIndex((item) => item.id === active);
    if (i >= 0) indicatorX.set(i * 44);
  }, [active, items, indicatorX]);

  return (
    <div
      className={cn(
        "relative flex flex-col gap-1 rounded-2xl border p-2",
        "bg-background/60 backdrop-blur-xl",
        className,
      )}
    >
      <motion.div
        aria-hidden
        style={{ x: springX, y: springY }}
        className="pointer-events-none absolute left-2 top-2 h-[44px] w-[44px] rounded-xl bg-primary/20 ring-1 ring-primary/40"
      />
      <AnimatePresence initial={false}>
        {items.map((item) => {
          const isActive = item.id === active;
          return (
            <motion.button
              key={item.id}
              onClick={() => onSelect(item.id)}
              aria-label={item.label}
              aria-current={isActive ? "page" : undefined}
              whileTap={{ scale: 0.9 }}
              className={cn(
                "relative z-10 flex h-[44px] w-[44px] items-center justify-center rounded-xl transition-colors",
                isActive ? "text-primary" : "text-muted-foreground hover:text-foreground",
              )}
            >
              {item.icon}
            </motion.button>
          );
        })}
      </AnimatePresence>
    </div>
  );
}
