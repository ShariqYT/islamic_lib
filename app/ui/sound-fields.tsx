"use client";
import { Toggle } from "@/app/ui/toggle";


import type { CSSProperties } from "react";
import { Check } from "lucide-react";
import { SelectField } from "@/app/ui/select";
import { instrumentationDetails, instrumentationValues, maxMoodsPerTrack, moodDetails, moodValues, type Mood } from "@/lib/catalog/sound";

const instrumentationOptions = [
  { value: "", label: "Not specified" },
  ...instrumentationValues.map((value) => ({ value, label: instrumentationDetails[value].label, description: instrumentationDetails[value].hint })),
];

/** "Vocals only / with daff / with instruments" picker used by uploads and the admin editors. */
export function InstrumentationSelect({ id, labelledBy, value, onChange, disabled }: {
  id?: string;
  labelledBy?: string;
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
}) {
  return <SelectField id={id} aria-labelledby={labelledBy} value={value} onValueChange={onChange} disabled={disabled} options={instrumentationOptions} />;
}

/** Toggle chips for moods (stations) and occasions (Ramadan & Eid collections). */
export function MoodPicker({ labelledBy, value, onChange, disabled }: {
  labelledBy: string;
  value: readonly string[];
  onChange: (value: Mood[]) => void;
  disabled?: boolean;
}) {
  const selected = new Set(value);
  const full = selected.size >= maxMoodsPerTrack;
  function toggle(mood: Mood) {
    const next = new Set(selected);
    if (next.has(mood)) next.delete(mood);
    else if (!full) next.add(mood);
    onChange(moodValues.filter((item) => next.has(item)));
  }
  return (
    <div className="mood-picker" role="group" aria-labelledby={labelledBy}>
      {moodValues.map((mood) => {
        const on = selected.has(mood);
        const details = moodDetails[mood];
        return (
          <Toggle
            key={mood}
            type="button"
            className="mood-picker-chip"
            data-kind={details.kind}
            pressed={on}
            disabled={disabled || (!on && full)}
            onClick={() => toggle(mood)}
            style={{ "--mood-a": details.colors[0], "--mood-b": details.colors[1] } as CSSProperties}
          >
            <span className="mood-picker-swatch" aria-hidden="true">{on ? <Check size={12} strokeWidth={3} /> : null}</span>
            {details.label}
          </Toggle>
        );
      })}
    </div>
  );
}
