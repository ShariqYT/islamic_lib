export type EffectLevels = { reverb: number; muffled: number; bass: number };
export type EffectPreset = "off" | "slowed" | "reverb" | "muffled" | "bass" | "custom";
export const EFFECT_PRESETS: { id: Exclude<EffectPreset, "custom">; label: string; levels: EffectLevels; speed?: number }[] = [
  { id: "off", label: "Off", levels: { reverb: 0, muffled: 0, bass: 0 } },
  { id: "slowed", label: "Slowed + reverb", levels: { reverb: 35, muffled: 0, bass: 0 }, speed: 0.85 },
  { id: "reverb", label: "Reverb", levels: { reverb: 35, muffled: 0, bass: 0 } },
  { id: "muffled", label: "Muffled", levels: { reverb: 0, muffled: 65, bass: 0 } },
  { id: "bass", label: "Bass boost", levels: { reverb: 0, muffled: 0, bass: 55 } },
];
export const FLAT_EFFECTS: EffectLevels = { reverb: 0, muffled: 0, bass: 0 };
export function normalizeEffects(value: Partial<EffectLevels> | null | undefined): EffectLevels {
  const level = (v: unknown) => typeof v === "number" && Number.isFinite(v) ? Math.max(0, Math.min(100, Math.round(v))) : 0;
  return { reverb: level(value?.reverb), muffled: level(value?.muffled), bass: level(value?.bass) };
}
export function effectsActive(effects: EffectLevels): boolean {
  return effects.reverb > 0 || effects.muffled > 0 || effects.bass > 0;
}
