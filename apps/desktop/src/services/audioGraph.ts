let context: AudioContext | null = null;
let analyser: AnalyserNode | null = null;
let connectedAudio: HTMLAudioElement | null = null;
let equalizerFilters: BiquadFilterNode[] = [];
let equalizerValues = [0, 0, 0, 0, 0];
const EQUALIZER_FREQUENCIES = [60, 250, 1000, 4000, 12000];

/** Connects only the actual local playback element; no synthetic source is generated. */
export async function connectAudioAnalysis(
  audio: HTMLAudioElement,
  bands = equalizerValues,
): Promise<AnalyserNode | null> {
  setAudioEqualizer(bands);
  const AudioContextCtor = window.AudioContext;
  if (!AudioContextCtor) return null;
  try {
    if (connectedAudio !== audio) {
      if (context) await context.close();
      context = new AudioContextCtor();
      const active = context;
      analyser = active.createAnalyser();
      analyser.fftSize = 128;
      analyser.smoothingTimeConstant = 0.82;
      const source = active.createMediaElementSource(audio);
      equalizerFilters = EQUALIZER_FREQUENCIES.map((frequency, index) => {
        const filter = active.createBiquadFilter();
        filter.type = "peaking";
        filter.frequency.value = frequency;
        filter.Q.value = 0.85;
        filter.gain.value = equalizerValues[index] ?? 0;
        return filter;
      });
      let previous: AudioNode = source;
      equalizerFilters.forEach((filter) => {
        previous.connect(filter);
        previous = filter;
      });
      previous.connect(analyser);
      analyser.connect(active.destination);
      connectedAudio = audio;
    }
    const active = context;
    if (!active) return null;
    if (active.state === "suspended") await active.resume();
    return analyser;
  } catch {
    return null;
  }
}

/** Updates the five peaking filters without rebuilding the media element source. */
export function setAudioEqualizer(bands: number[]) {
  equalizerValues = EQUALIZER_FREQUENCIES.map((_, index) => {
    const value = Number(bands[index] ?? 0);
    return Number.isFinite(value) ? Math.max(-12, Math.min(12, value)) : 0;
  });
  equalizerFilters.forEach((filter, index) => {
    filter.gain.value = equalizerValues[index] ?? 0;
  });
}

export function currentAudioAnalyser(): AnalyserNode | null {
  return analyser;
}

export async function closeAudioAnalysis() {
  const old = context;
  context = null;
  analyser = null;
  connectedAudio = null;
  equalizerFilters = [];
  if (old && old.state !== "closed") await old.close().catch(() => undefined);
}
