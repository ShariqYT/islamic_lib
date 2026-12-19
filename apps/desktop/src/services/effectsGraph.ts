import { normalizeEffects, type EffectLevels } from "../lib/audioEffects";

/** Small, bounded stereo impulse; created only when reverb is first enabled. */
function createImpulse(context: BaseAudioContext): AudioBuffer {
  const frames = Math.ceil(context.sampleRate * 1.5);
  const buffer = context.createBuffer(2, frames, context.sampleRate);
  for (let channel = 0; channel < 2; channel++) {
    const data = buffer.getChannelData(channel);
    let seed = channel + 37;
    for (let i = 0; i < frames; i++) {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      data[i] = (seed / 0x80000000 - 1) * Math.pow(1 - i / frames, 2.8);
    }
  }
  return buffer;
}

/** Dry path is always live. The expensive convolver is disconnected when off. */
export function createEffectsGraph(context: BaseAudioContext) {
  const input = context.createGain();
  const bass = context.createBiquadFilter();
  bass.type = "lowshelf"; bass.frequency.value = 110;
  const muffled = context.createBiquadFilter();
  muffled.type = "lowpass"; muffled.Q.value = 0.707;
  const headroom = context.createGain();
  const dry = context.createGain();
  const wet = context.createGain();
  const output = context.createGain();
  let reverb: ConvolverNode | null = null;
  let disconnectTimer: ReturnType<typeof setTimeout> | null = null;
  input.connect(bass); bass.connect(muffled); muffled.connect(headroom);
  headroom.connect(dry); dry.connect(output); wet.connect(output);
  const ramp = (param: AudioParam, value: number) => {
    try { param.setTargetAtTime(value, context.currentTime, 0.025); } catch { param.value = value; }
  };
  function apply(raw: EffectLevels, immediate = false) {
    const levels = normalizeEffects(raw);
    const set = immediate ? (param: AudioParam, value: number) => { param.value = value; } : ramp;
    set(bass.gain, levels.bass * 0.09); // <= 9 dB, with compensating headroom
    // A zero-gain shelf is transparent when muffling is bypassed, unlike a
    // low-pass filter left just below Nyquist.
    muffled.type = levels.muffled === 0 ? "lowshelf" : "lowpass";
    muffled.gain.value = 0;
    set(muffled.frequency, Math.min(context.sampleRate * 0.45, 20000 * Math.pow(0.085, levels.muffled / 100)));
    set(headroom.gain, Math.pow(10, -(levels.bass * 0.09 + levels.reverb * 0.015) / 20));
    set(dry.gain, 1 - levels.reverb * 0.003);
    if (levels.reverb > 0) {
      if (disconnectTimer) { clearTimeout(disconnectTimer); disconnectTimer = null; }
      if (!reverb) {
        reverb = context.createConvolver();
        reverb.buffer = createImpulse(context);
        headroom.connect(reverb); reverb.connect(wet);
      }
      set(wet.gain, levels.reverb * 0.006);
    } else {
      set(wet.gain, 0);
      // Let the wet signal ramp down before disconnecting to avoid a click.
      if (reverb && !disconnectTimer) {
        disconnectTimer = setTimeout(() => {
          disconnectTimer = null;
          if (!reverb) return;
          const old = reverb; reverb = null;
          old.disconnect(); headroom.disconnect(old);
        }, 200);
      }
    }
  }
  apply({ reverb: 0, muffled: 0, bass: 0 }, true);
  return { input, output, apply };
}
