"use client";

import { useSyncExternalStore } from "react";
import { BatteryCharging, Gauge, Sparkles, X } from "lucide-react";
import {
  PERFORMANCE_STORAGE_KEY,
  type PerformancePreference,
  writePerformancePreference,
} from "@/lib/perf/tier";

const options: { value: PerformancePreference; label: string; description: string; icon: typeof Gauge }[] = [
  { value: "full", label: "Full effects", description: "Every animation, glass and motion effect. Best on capable devices.", icon: Sparkles },
  { value: "auto", label: "Automatic", description: "Battery saver turns on for iPhones, iPads and phones with 4 GB of memory or less.", icon: Gauge },
  { value: "lite", label: "Battery saver", description: "No blur, looping or scroll animations. Smoothest on older phones.", icon: BatteryCharging },
];

/** One-time chooser shown to new visitors so they can pick a performance tier. */
export function PerformanceChooser() {
  const open = useSyncExternalStore(
    () => () => undefined,
    () => {
      try {
        const stored = window.localStorage.getItem(PERFORMANCE_STORAGE_KEY);
        return stored !== "lite" && stored !== "full" && stored !== "auto";
      } catch {
        return false;
      }
    },
    () => false,
  );

  if (!open) return null;

  function choose(next: PerformancePreference) {
    try { writePerformancePreference(next); } catch { /* ignore */ }
    window.setTimeout(() => window.location.reload(), 250);
  }

  return (
    <div className="performance-chooser-overlay" role="dialog" aria-modal="true" aria-labelledby="performance-chooser-title">
      <div className="performance-chooser-card">
        <button type="button" className="performance-chooser-close" aria-label="Use full effects and close" onClick={() => choose("full")}>
          <X size={16} aria-hidden="true" />
        </button>
        <h2 id="performance-chooser-title">Choose your experience</h2>
        <p>Pick how much motion and glass this device should use. You can change this later in Settings.</p>
        <div className="performance-chooser-options" role="radiogroup" aria-label="Performance mode">
          {options.map(({ value, label, description, icon: Icon }) => (
            <button key={value} type="button" role="radio" aria-checked={false} className="performance-chooser-option" onClick={() => choose(value)}>
              <span className="performance-chooser-icon" aria-hidden="true"><Icon size={18} /></span>
              <span className="performance-chooser-copy"><strong>{label}</strong><small>{description}</small></span>
            </button>
          ))}
        </div>
        <p className="performance-chooser-hint">Default: full effects.</p>
      </div>
    </div>
  );
}
