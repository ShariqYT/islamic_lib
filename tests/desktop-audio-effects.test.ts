import { describe, expect, it } from "vitest";
import { EFFECT_PRESETS, effectsActive, normalizeEffects } from "../apps/desktop/src/lib/audioEffects";

describe("desktop playback effects", () => {
  it("clamps malformed stored values and applies independent levels", () => {
    expect(normalizeEffects({ reverb: 110, muffled: -2, bass: NaN })).toEqual({ reverb: 100, muffled: 0, bass: 0 });
    expect(normalizeEffects({ reverb: 12.7, bass: 34 })).toEqual({ reverb: 13, muffled: 0, bass: 34 });
    expect(effectsActive(normalizeEffects(null))).toBe(false);
    expect(effectsActive(normalizeEffects({ bass: 1 }))).toBe(true);
  });
  it("offers a bypass and a pitch-preserving slowed plus reverb preset", () => {
    expect(EFFECT_PRESETS.find((preset) => preset.id === "off")?.levels).toEqual({ reverb: 0, muffled: 0, bass: 0 });
    expect(EFFECT_PRESETS.find((preset) => preset.id === "slowed")).toMatchObject({ speed: 0.85, levels: { reverb: 35 } });
  });
});
