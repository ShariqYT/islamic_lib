import type { CSSProperties } from "react";
import { Power, RotateCcw } from "lucide-react";
import { usePlayer } from "../stores/player";
import { Switch } from "./ui/switch";
import { EQUALIZER_BANDS, EQUALIZER_PRESETS } from "../lib/eq";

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
    <div className={`eq-console ${equalizerEnabled ? "" : "eq-bypassed"}`}>
      <div className="eq-console-head">
        <div>
          <span className="overline">FIVE-BAND EQUALIZER</span>
          <p className="eq-console-sub">Shapes local &amp; downloaded recordings</p>
        </div>
        <label className="eq-power" title={equalizerEnabled ? "Bypass EQ" : "Engage EQ"}>
          <Power size={14} strokeWidth={2.2} aria-hidden />
          <Switch
            checked={equalizerEnabled}
            onCheckedChange={setEqualizerEnabled}
            aria-label="Equalizer enabled"
          />
        </label>
      </div>

      <div className="eq-preset-strip" role="group" aria-label="EQ presets">
        {EQUALIZER_PRESETS.map((preset) => (
          <button
            key={preset.name}
            className={`eq-chip ${equalizerPreset === preset.name ? "selected" : ""}`}
            title={preset.detail}
            onClick={() => setEqualizerPreset(preset.name, [...preset.bands])}
          >
            {preset.name}
          </button>
        ))}
      </div>

      <div className="eq-rail">
        {EQUALIZER_BANDS.map((band, index) => {
          const value = equalizer[index] ?? 0;
          return (
            <label className="eq-fader" key={band} htmlFor={`eq-${idSuffix}-${index}`}>
              <span className={`eq-gain ${value > 0 ? "pos" : value < 0 ? "neg" : ""}`}>
                {value > 0 ? `+${value}` : value}
              </span>
              <input
                id={`eq-${idSuffix}-${index}`}
                className="eq-fader-input"
                type="range"
                min={-12}
                max={12}
                step={1}
                value={value}
                disabled={!equalizerEnabled}
                aria-label={`${band} gain in decibels`}
                style={{ "--eq-fill": `${((value + 12) / 24) * 100}%` } as CSSProperties}
                onChange={(e) => {
                  const next = [...equalizer];
                  next[index] = Number(e.target.value);
                  setEqualizer(next);
                }}
              />
              <span className="eq-band-label">{band.replace(" Hz", "").replace(" kHz", "k")}</span>
            </label>
          );
        })}
      </div>

      <button
        className="eq-reset"
        onClick={() => setEqualizerPreset("Flat", [0, 0, 0, 0, 0])}
      >
        <RotateCcw size={12} /> Reset to flat
      </button>
    </div>
  );
}
