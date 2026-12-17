"use client";
import * as Dialog from "@radix-ui/react-dialog";
import { RadioGroup, RadioItem } from "@/app/ui/radio-group";

import { useEffect, useRef, useState } from "react";
import { ArrowUpRight, BatteryCharging, Gauge, Layers as ContextIcon, SlidersHorizontal, X } from "lucide-react";
import {
  PERFORMANCE_STORAGE_KEY,
  type PerformancePreference,
  writePerformancePreference,
} from "@/lib/perf/tier";

const options: { value: PerformancePreference; label: string; description: string; icon: typeof Gauge }[] = [
  { value: "full", label: "Full effects", description: "Enjoy the full experience with animations and glass effects.", icon: ContextIcon },
  { value: "auto", label: "Automatic", description: "Adapts to your device, using battery saver when needed.", icon: Gauge },
  { value: "lite", label: "Battery saver", description: "Less motion and no blur for a lighter, smoother experience.", icon: BatteryCharging },
];

/** One-time chooser shown to new visitors so they can pick a performance tier. */
export function PerformanceChooser() {
  const [open, setOpen] = useState(false);
  const closing = useRef(false);
  const reloadTimer = useRef<number | undefined>(undefined);

  useEffect(() => () => window.clearTimeout(reloadTimer.current), []);

  useEffect(() => {
    let timer: number | undefined;
    // Let streamed page content hydrate before Radix marks the background
    // aria-hidden; otherwise it can mutate server markup during hydration.
    const schedule = () => {
      timer = window.setTimeout(() => {
        try {
          const stored = window.localStorage.getItem(PERFORMANCE_STORAGE_KEY);
          setOpen(stored !== "lite" && stored !== "full" && stored !== "auto");
        } catch { /* Storage can be unavailable in private contexts. */ }
      }, 100);
    };
    if (document.readyState === "complete") schedule();
    else window.addEventListener("load", schedule, { once: true });
    return () => {
      window.removeEventListener("load", schedule);
      if (timer !== undefined) window.clearTimeout(timer);
    };
  }, []);

  function choose(next: PerformancePreference) {
    if (closing.current) return;
    closing.current = true;
    try { writePerformancePreference(next); } catch { /* ignore */ }
    setOpen(false);
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    reloadTimer.current = window.setTimeout(() => window.location.reload(), reducedMotion ? 0 : 340);
  }

  return (
    <Dialog.Root open={open} onOpenChange={(next) => { if (!next) choose("full"); }}><Dialog.Portal><Dialog.Overlay className="performance-chooser-overlay">
      <Dialog.Content className="performance-chooser-card">
        <button type="button" className="performance-chooser-close" aria-label="Use full effects and close" onClick={() => choose("full")}>
          <X size={16} aria-hidden="true" />
        </button>
        <div className="performance-chooser-heading">
          <span className="performance-chooser-heading-icon" aria-hidden="true"><SlidersHorizontal size={20} /></span>
          <div>
            <span className="performance-chooser-eyebrow">MAKE IT YOURS</span>
            <Dialog.Title>Choose your experience</Dialog.Title>
            <Dialog.Description>Choose how IslamicLib looks and feels on this device.</Dialog.Description>
          </div>
        </div>
        <div className="performance-chooser-section-label">DISPLAY &amp; MOTION <span>Choose one</span></div>
        <RadioGroup className="performance-chooser-options" value={""} onValueChange={(value) => choose(value as PerformancePreference)} aria-label="Performance mode">
          {options.map(({ value, label, description, icon: Icon }) => (
            <RadioItem key={value} type="button" value={value}  className="performance-chooser-option" >
              <span className="performance-chooser-icon" aria-hidden="true"><Icon size={18} /></span>
              <span className="performance-chooser-copy"><strong>{label}{value === "full" && <span className="performance-chooser-default">Default</span>}</strong><small>{description}</small></span>
              <ArrowUpRight className="performance-chooser-arrow" size={17} aria-hidden="true" />
            </RadioItem>
          ))}
        </RadioGroup>
        <p className="performance-chooser-hint">You can change this anytime in <strong>Settings</strong>.</p>
      </Dialog.Content>
    </Dialog.Overlay></Dialog.Portal></Dialog.Root>
  );
}
