import type { CSSProperties } from "react";
import { AudioLines, RotateCcw } from "lucide-react";
import { EFFECT_PRESETS, type EffectLevels } from "../lib/audioEffects";
import { usePlayer } from "../stores/player";

/** Playback-only effects; the original file and the independent EQ are untouched. */
export function AudioEffectsPanel() {
  const levels = usePlayer((s) => s.audioEffects);
  const preset = usePlayer((s) => s.audioEffectPreset);
  const setPreset = usePlayer((s) => s.setAudioEffectPreset);
  const setLevel = usePlayer((s) => s.setAudioEffectLevel);
  const speed = usePlayer((s) => s.speed);
  const setSpeed = usePlayer((s) => s.setSpeed);
  const processing = usePlayer((s) => s.audioProcessing);
  return <section className="audio-effects" data-tour="audio-effects" aria-label="Playback effects">
    <div className="audio-effects-heading"><span className="audio-effects-icon"><AudioLines size={17}/></span><div><span className="eyebrow">LISTEN YOUR WAY</span><h3>Playback effects</h3><p>Shape the sound without changing your files.</p></div></div>
    <div className="audio-effects-presets" role="group" aria-label="Playback effect presets">
      {EFFECT_PRESETS.map((item) => <button key={item.id} type="button" className={`eq-chip ${preset === item.id ? "selected" : ""}`} aria-pressed={preset === item.id} onClick={() => setPreset(item.id)}>{item.label}</button>)}
    </div>
    <div className="audio-effects-sliders">
      {([['reverb', 'Reverb'], ['muffled', 'Muffled'], ['bass', 'Bass boost']] as [keyof EffectLevels, string][]).map(([key, label]) => <label key={key} className="audio-effects-row">
        <span>{label}</span><input type="range" min="0" max="100" step="1" value={levels[key]} aria-label={`${label} amount`} onChange={(event) => setLevel(key, Number(event.target.value))} style={{ '--range-fill': `${levels[key]}%` } as CSSProperties}/><output>{levels[key]}%</output>
      </label>)}
    </div>
    <div className="audio-effects-speed"><span>Playback speed <b>{speed}×</b></span><button type="button" onClick={() => setSpeed(1)} disabled={speed === 1}><RotateCcw size={13}/> Normal speed</button></div>
    <p className="audio-effects-note">Slowed + reverb sets 0.85× and preserves pitch when supported. Extreme slowdown can sound artificial. Off bypasses effects without changing speed.</p>
    <p className="audio-effects-note">Crossfade pauses while effects or slowdown are active. Some online streams cannot be processed; no audio is modified or uploaded.</p>
    {processing === "unavailable" && <p className="audio-effects-status" role="status">Effects are unavailable for this recording’s playback source. It will play without them.</p>}
  </section>;
}
