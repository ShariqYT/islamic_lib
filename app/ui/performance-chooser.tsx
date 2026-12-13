"use client";
import * as Dialog from "@radix-ui/react-dialog";
import { RadioGroup, RadioItem } from "@/app/ui/radio-group";

import { useEffect, useState } from "react";
import { BatteryCharging, Gauge, Layers as ContextIcon, X } from "lucide-react";
import {
  PERFORMANCE_STORAGE_KEY,
  type PerformancePreference,
  writePerformancePreference,
} from "@/lib/perf/tier";

const options: { value: PerformancePreference; label: string; description: string; icon: typeof Gauge }[] = [
  { value: "full", label: "Full effects", description: "Every animation, glass and motion effect. Best on capable devices.", icon: ContextIcon },
  { value: "auto", label: "Automatic", description: "Battery saver turns on for iPhones, iPads and phones with 4 GB of memory or less.", icon: Gauge },
  { value: "lite", label: "Battery saver", description: "No blur, looping or scroll animations. Smoothest on older phones.", icon: BatteryCharging },
];

/** One-time chooser shown to new visitors so they can pick a performance tier. */
export function PerformanceChooser() {
  const [open, setOpen] = useState(false);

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

  if (!open) return null;

  function choose(next: PerformancePreference) {
    try { writePerformancePreference(next); } catch { /* ignore */ }
    window.setTimeout(() => window.location.reload(), 250);
  }

  return (
    <Dialog.Root open={open} onOpenChange={(next) => { if (!next) choose("full"); }}><Dialog.Portal><Dialog.Overlay className="performance-chooser-overlay">
      <Dialog.Content className="performance-chooser-card">
        <button type="button" className="performance-chooser-close" aria-label="Use full effects and close" onClick={() => choose("full")}>
          <X size={16} aria-hidden="true" />
        </button>
        <Dialog.Title>Choose your experience</Dialog.Title>
        <Dialog.Description>Pick how much motion and glass this device should use. You can change this later in Settings.</Dialog.Description>
        <RadioGroup className="performance-chooser-options" value={""} onValueChange={(value) => choose(value as PerformancePreference)} aria-label="Performance mode">
          {options.map(({ value, label, description, icon: Icon }) => (
            <RadioItem key={value} type="button" value={value}  className="performance-chooser-option" >
              <span className="performance-chooser-icon" aria-hidden="true"><Icon size={18} /></span>
              <span className="performance-chooser-copy"><strong>{label}</strong><small>{description}</small></span>
            </RadioItem>
          ))}
        </RadioGroup>
        <p className="performance-chooser-hint">Default: full effects.</p>
      </Dialog.Content>
    </Dialog.Overlay></Dialog.Portal></Dialog.Root>
  );
}
