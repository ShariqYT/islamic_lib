let context: AudioContext | null = null;
let analyser: AnalyserNode | null = null;
let connectedAudio: HTMLAudioElement | null = null;

/** Connects only the actual local playback element; no synthetic source is generated. */
export async function connectAudioAnalysis(
  audio: HTMLAudioElement,
): Promise<AnalyserNode | null> {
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
      source.connect(analyser);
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
export function currentAudioAnalyser(): AnalyserNode | null {
  return analyser;
}
export async function closeAudioAnalysis() {
  const old = context;
  context = null;
  analyser = null;
  connectedAudio = null;
  if (old && old.state !== "closed") await old.close().catch(() => undefined);
}
