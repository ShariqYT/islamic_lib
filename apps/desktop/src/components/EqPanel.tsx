import { AudioEffectsPanel } from "./AudioEffectsPanel";
import { AnimatedNumber } from './AnimatedNumber';
import { useRef, useState } from "react";
import { Power, RotateCcw } from "lucide-react";
import { usePlayer } from "../stores/player";
import { Switch } from "./ui/switch";
import { EQUALIZER_BANDS, EQUALIZER_PRESETS } from "../lib/eq";
import { HintTooltip } from "./ui/tooltip";

const GAIN_MIN = -12;
const GAIN_MAX = 12;
const clampGain = (v: number) => Math.min(GAIN_MAX, Math.max(GAIN_MIN, Math.round(v)));

/**
 * Parametric-feel 5-band EQ with vertical faders and one-tap presets.
 * Rendered inside the full-screen player and settings. Respects the
 * equalizerEnabled master switch (bypass keeps your curve intact).
 */
export function EqPanel({ idSuffix = "np" }: { idSuffix?: string }) {
  const equalizer = usePlayer((s) => s.equalizer);
  const equalizerPreset = usePlayer((s) => s.equalizerPreset);
  const equalizerEnabled = usePlayer((s) => s.equalizerEnabled);
  const setEqualizer = usePlayer((s) => s.setEqualizer);
  const setEqualizerPreset = usePlayer((s) => s.setEqualizerPreset);
  const setEqualizerEnabled = usePlayer((s) => s.setEqualizerEnabled);

  return (
    <>
    <div className={`eq-console ${equalizerEnabled ? "" : "eq-bypassed"}`}>
      <div className="eq-console-head">
        <div>
          <span className="eq-console-overline">FIVE-BAND EQUALIZER</span>
          <p className="eq-console-sub">Shapes local &amp; downloaded recordings</p>
        </div>
        <HintTooltip label={equalizerEnabled ? "Bypass EQ" : "Engage EQ"} side="top">
          <label className="eq-power">
          <Power size={14} strokeWidth={2.2} aria-hidden />
          <span className="eq-power-status">{equalizerEnabled ? "On" : "Bypassed"}</span>
          <Switch
            checked={equalizerEnabled}
            onCheckedChange={setEqualizerEnabled}
            aria-label="Equalizer enabled"
          />
          </label>
        </HintTooltip>
      </div>

      <div className="eq-preset-strip" role="group" aria-label="EQ presets">
        {EQUALIZER_PRESETS.map((preset) => (
          <HintTooltip key={preset.name} label={preset.detail} side="top">
            <button
              type="button"
              aria-pressed={equalizerPreset === preset.name}
              className={`eq-chip ${equalizerPreset === preset.name ? "selected" : ""}`}
              onClick={() => setEqualizerPreset(preset.name, [...preset.bands])}
            >
              {preset.name}
            </button>
          </HintTooltip>
        ))}
      </div>

      <div className="eq-rail">
        {EQUALIZER_BANDS.map((band, index) => {
          const value = equalizer[index] ?? 0;
          return (
            <label className="eq-fader" key={band} htmlFor={`eq-${idSuffix}-${index}`}>
              <span className={`eq-gain ${value > 0 ? "pos" : value < 0 ? "neg" : ""}`}>
                <AnimatedNumber value={value} display={value > 0 ? `+${value}` : String(value)}/> <span className="eq-gain-unit">dB</span>
              </span>
              <Fader
                id={`eq-${idSuffix}-${index}`}
                label={`${band} gain in decibels`}
                value={value}
                disabled={!equalizerEnabled}
                onChange={(gain) => {
                  const next = [...equalizer];
                  next[index] = gain;
                  setEqualizer(next);
                }}
              />
              <span className="eq-band-label">{band.replace(" Hz", "").replace(" kHz", "k")}</span>
            </label>
          );
        })}
      </div>

      <button
        type="button"
        className="eq-reset"
        onClick={() => setEqualizerPreset("Flat", [0, 0, 0, 0, 0])}
      >
        <RotateCcw size={12} /> Reset to flat
      </button>
    </div>
    <AudioEffectsPanel />
    </>
  );
}

/** Vertical fader with pointer-accurate gain math (click jumps to the tapped
 * position, drag follows the pointer) plus full keyboard support. Native
 * `input[type=range]` with vertical writing-mode maps clicks unreliably. */
function Fader({
  id,
  label,
  value,
  disabled,
  onChange,
}: {
  id: string;
  label: string;
  value: number;
  disabled: boolean;
  onChange: (gain: number) => void;
}) {
  const trackRef = useRef<HTMLDivElement>(null);
  const [dragging, setDragging] = useState(false);
  const pct = ((value - GAIN_MIN) / (GAIN_MAX - GAIN_MIN)) * 100;

  const setFromPointer = (clientY: number) => {
    const el = trackRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (rect.height <= 0) return;
    const ratio = 1 - (clientY - rect.top) / rect.height;
    onChange(clampGain(GAIN_MIN + Math.min(1, Math.max(0, ratio)) * (GAIN_MAX - GAIN_MIN)));
  };

  return (
    <div
      id={id}
      ref={trackRef}
      role="slider"
      tabIndex={disabled ? -1 : 0}
      aria-label={label}
      aria-orientation="vertical"
      aria-valuemin={GAIN_MIN}
      aria-valuemax={GAIN_MAX}
      aria-valuenow={value}
      aria-valuetext={`${value > 0 ? "+" : ""}${value} decibels`}
      aria-disabled={disabled}
      className={`eq-fader-track ${dragging ? "dragging" : ""} ${disabled ? "disabled" : ""}`}
      onPointerDown={(e) => {
        if (disabled) return;
        e.preventDefault();
        e.currentTarget.setPointerCapture(e.pointerId);
        setDragging(true);
        setFromPointer(e.clientY);
      }}
      onPointerMove={(e) => {
        if (dragging && !disabled) setFromPointer(e.clientY);
      }}
      onPointerUp={() => setDragging(false)}
      onPointerCancel={() => setDragging(false)}
      onKeyDown={(e) => {
        if (disabled) return;
        if (e.key === "ArrowUp" || e.key === "ArrowRight") { e.preventDefault(); onChange(clampGain(value + 1)); }
        else if (e.key === "ArrowDown" || e.key === "ArrowLeft") { e.preventDefault(); onChange(clampGain(value - 1)); }
        else if (e.key === "Home") { e.preventDefault(); onChange(GAIN_MAX); }
        else if (e.key === "End") { e.preventDefault(); onChange(GAIN_MIN); }
        else if (e.key === "0") { e.preventDefault(); onChange(0); }
      }}
    >
      <div className="eq-fader-fill" style={{ height: `${pct}%` }} />
      <div className="eq-fader-thumb" style={{ bottom: `calc(${pct}% - 8px)` }} />
    </div>
  );
}
