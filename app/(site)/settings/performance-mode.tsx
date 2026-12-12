"use client";
import { RadioGroup, RadioItem } from "@/app/ui/radio-group";

import { useState, useSyncExternalStore } from "react";
import { BatteryCharging, Gauge, Layers as ContextIcon } from "lucide-react";
import { showToast } from "@/app/ui/toast-viewport";
import { currentNavigatorHints, detectPerformanceTier, readPerformancePreference, writePerformancePreference, type PerformancePreference } from "@/lib/perf/tier";

const options: { value: PerformancePreference; label: string; description: string; icon: typeof Gauge }[] = [
  { value: "auto", label: "Automatic", description: "Recommended. Battery saver turns on for iPhones, iPads and phones with 4 GB of memory or less.", icon: Gauge },
  { value: "lite", label: "Battery saver", description: "No blur, looping or scroll animations. Smoothest on older phones and easiest on the battery.", icon: BatteryCharging },
  { value: "full", label: "Full effects", description: "Every animation and glass effect, even on this device.", icon: ContextIcon },
];

const noop = () => () => undefined;

/** Lets a listener override the automatic performance tier (stored on this device only). */
export function PerformanceMode() {
  const stored = useSyncExternalStore(noop, readPerformancePreference, () => "auto" as PerformancePreference);
  const detected = useSyncExternalStore(noop, () => detectPerformanceTier(currentNavigatorHints()), () => "full" as const);
  const [choice, setChoice] = useState<PerformancePreference | null>(null);
  const value = choice ?? stored;

  function choose(next: PerformancePreference) {
    if (next === value) return;
    setChoice(next);
    writePerformancePreference(next);
    showToast(next === "lite" ? "Battery saver on" : next === "full" ? "Full effects on" : "Automatic performance", "success", { description: "Reloading to apply…" });
    window.setTimeout(() => window.location.reload(), 700);
  }

  return (
    <div className="performance-mode">
      <RadioGroup className="performance-options" value={value} onValueChange={(next) => choose(next as PerformancePreference)} aria-label="Performance mode">
        {options.map(({ value: option, label, description, icon: Icon }) => (
          <RadioItem key={option} type="button" value={option}  className="performance-option" >
            <span className="performance-option-icon" aria-hidden="true"><Icon size={18} /></span>
            <span className="performance-option-copy"><strong>{label}</strong><small>{description}</small></span>
          </RadioItem>
        ))}
      </RadioGroup>
      <p className="ui-hint">This device is detected as <strong>{detected === "lite" ? "battery saver" : "full effects"}</strong>{value === "auto" ? " and uses that automatically." : "."}</p>
    </div>
  );
}
