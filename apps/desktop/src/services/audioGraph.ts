import { normalizeEffects, type EffectLevels } from "../lib/audioEffects";
import { createEffectsGraph } from "./effectsGraph";
import type { SoundTouchNode } from "@soundtouchjs/audio-worklet";

/**
 * WebAudio analysis + 5-band peaking equalizer graph.
 *
 * Graph topology (when EQ/analysis is active):
 *   HTMLAudioElement -> MediaElementAudioSourceNode
 *     -> BiquadFilter[60 Hz] -> BiquadFilter[230 Hz] -> BiquadFilter[910 Hz]
 *     -> BiquadFilter[3.6 kHz] -> BiquadFilter[14 kHz]
 *     -> SmoothingLowpassFilter (softens time-stretch grain at <1x speeds)
 *     -> MasterGainNode (supports smooth crossfading)
 *     -> AnalyserNode -> AudioContext.destination
 *
 * Also supports `connectStreamAnalysis` (with a zero-gain sink to destination
 * so Chromium always pulls FFT frames) and `connectRemoteProbe` for CORS-free
 * remote streams.
 */

export const EQ_FREQUENCIES = [60, 230, 910, 3600, 14000] as const;

let context: AudioContext | null = null;
let analyser: AnalyserNode | null = null;
let filters: BiquadFilterNode[] = [];
let smoothingFilter: BiquadFilterNode | null = null;
let masterGain: GainNode | null = null;
let currentSource: MediaElementAudioSourceNode | null = null;
let effectsGraph: ReturnType<typeof createEffectsGraph> | null = null;
let effectLevels: EffectLevels = normalizeEffects(null);
let pitchNode: SoundTouchNode | null = null;
let pitchLoad: Promise<SoundTouchNode> | null = null;
let pitchElement: HTMLAudioElement | null = null;
let pitchGeneration = 0;
let pitchFailureNotified = false;
const sourceByElement = new WeakMap<HTMLMediaElement, MediaElementAudioSourceNode>();

let streamContext: AudioContext | null = null;
let streamAnalyser: AnalyserNode | null = null;
let streamSinkGain: GainNode | null = null;
const streamSourceByElement = new WeakMap<HTMLMediaElement, MediaStreamAudioSourceNode>();
let activeAnalyser: AnalyserNode | null = null;

// Hidden probe element for remote streams when direct CORS capture is unavailable.
let probeAudio: HTMLAudioElement | null = null;

type CapturableMediaElement = HTMLMediaElement & {
  captureStream?: () => MediaStream;
  mozCaptureStream?: () => MediaStream;
};

function ensureGraph(): { ctx: AudioContext; node: AnalyserNode } | null {
  if (typeof window === "undefined") return null;
  const Ctor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!Ctor) return null;
  if (!context) {
    // latencyHint: "playback" uses a larger internal buffer so WSOLA
    // pitch-preserved time-stretching at <1x and >1x speeds never starves or jitters.
    context = new Ctor({ latencyHint: "playback" });
  }
  if (!analyser) {
    analyser = context.createAnalyser();
    analyser.fftSize = 1024;
    analyser.smoothingTimeConstant = 0.8;
    analyser.minDecibels = -88;
    analyser.maxDecibels = -12;

    filters = EQ_FREQUENCIES.map((freq, idx) => {
      const f = context!.createBiquadFilter();
      f.type = idx === 0 ? "lowshelf" : idx === EQ_FREQUENCIES.length - 1 ? "highshelf" : "peaking";
      f.frequency.value = freq;
      f.Q.value = 1.1;
      f.gain.value = 0;
      return f;
    });

    smoothingFilter = context.createBiquadFilter();
    smoothingFilter.type = "lowpass";
    smoothingFilter.frequency.value = 20000;
    smoothingFilter.Q.value = 0.707;

    masterGain = context.createGain();
    masterGain.gain.value = 1;

    for (let i = 0; i < filters.length - 1; i++) {
      filters[i]!.connect(filters[i + 1]!);
    }
    const last = filters[filters.length - 1];
    if (last) {
      last.connect(smoothingFilter);
      effectsGraph = createEffectsGraph(context);
      effectsGraph.apply(effectLevels);
      smoothingFilter.connect(effectsGraph.input);
      effectsGraph.output.connect(masterGain);
      masterGain.connect(analyser);
    }
    analyser.connect(context.destination);
  }
  return { ctx: context, node: analyser };
}

/** Store the levels even before the first audio source opens the graph. */
export function setAudioEffects(levels: EffectLevels): void {
  effectLevels = normalizeEffects(levels);
  effectsGraph?.apply(effectLevels);
}

function preservePitch(audio: HTMLAudioElement, enabled: boolean) {
  const media = audio as HTMLAudioElement & { webkitPreservesPitch?: boolean; mozPreservesPitch?: boolean };
  media.preservesPitch = enabled;
  media.webkitPreservesPitch = enabled;
  media.mozPreservesPitch = enabled;
}

export function isPitchCorrectionActive(audio: HTMLAudioElement): boolean {
  return pitchElement === audio && pitchNode !== null;
}

/** Use a dedicated real-time pitch shifter for moderate slowdown. Fallback is
 * WebView's own pitch-preserving playback if worklets cannot be loaded. */
export async function configurePitchCorrection(audio: HTMLAudioElement, rate: number): Promise<void> {
  const source = sourceByElement.get(audio);
  const head = filters[0];
  const ctx = context;
  if (!source || !head || !ctx || source !== currentSource) return;
  const serial = ++pitchGeneration;
  const wantsPitch = rate >= 0.5 && rate < 0.99;
  if (!wantsPitch) {
    if (pitchElement === audio && pitchNode) {
      try { source.disconnect(); pitchNode.disconnect(); source.connect(head); } catch { /* already disconnected */ }
      pitchElement = null;
    }
    preservePitch(audio, rate >= 0.5);
    return;
  }
  if (pitchElement === audio && pitchNode) {
    pitchNode.playbackRate.value = rate;
    preservePitch(audio, false);
    return;
  }
  try {
    if (!pitchLoad) {
      pitchLoad = (async () => {
        const [{ SoundTouchNode }, { default: processorUrl }] = await Promise.all([
          import("@soundtouchjs/audio-worklet"),
          import("@soundtouchjs/audio-worklet/processor?url"),
        ]);
        await SoundTouchNode.register(ctx, processorUrl);
        return new SoundTouchNode({ context: ctx });
      })();
    }
    const node = await pitchLoad;
    if (serial !== pitchGeneration || context !== ctx || currentSource !== source || audio.playbackRate !== rate) return;
    node.playbackRate.value = rate;
    node.pitch.value = 1;
    source.disconnect();
    source.connect(node); node.connect(head);
    pitchNode = node; pitchElement = audio;
    preservePitch(audio, false);
  } catch (error) {
    // A stale async failure must not change a newer source or playback rate.
    if (context === ctx) pitchLoad = null;
    if (serial !== pitchGeneration || context !== ctx || currentSource !== source || audio.playbackRate !== rate) return;
    try { source.disconnect(); pitchNode?.disconnect(); source.connect(head); } catch { /* already disconnected */ }
    pitchElement = null;
    preservePitch(audio, true);
    if (!pitchFailureNotified) {
      pitchFailureNotified = true;
      console.warn("Enhanced slowdown unavailable; using browser playback", error);
      window.dispatchEvent(new CustomEvent("nasheed-toast", { detail: "Enhanced slowdown unavailable here; using standard pitch-preserving playback." }));
    }
  }
}

/** Adjust the anti-aliasing/warmth filter based on playback speed (<1x speeds get gentle HF smoothing). */
export function setAudioSpeedSmoothing(speed: number): void {
  if (!smoothingFilter || !context) return;
  const targetFreq =
    speed < 0.7
      ? 12500
      : speed < 0.98
        ? 15500
        : 20000;
  try {
    smoothingFilter.frequency.setTargetAtTime(targetFreq, context.currentTime, 0.04);
  } catch {
    smoothingFilter.frequency.value = targetFreq;
  }
}

/** Set master WebAudio gain (0..1) for smooth crossfade transitions. */
export function setMasterGraphGain(gain: number, rampSeconds = 0.03): void {
  if (!masterGain || !context) return;
  const clamped = Math.max(0, Math.min(1, Number.isFinite(gain) ? gain : 1));
  try {
    if (rampSeconds > 0) {
      masterGain.gain.setTargetAtTime(clamped, context.currentTime, rampSeconds / 3);
    } else {
      masterGain.gain.setValueAtTime(clamped, context.currentTime);
    }
  } catch {
    masterGain.gain.value = clamped;
  }
}

export async function connectAudioAnalysis(
  element: HTMLAudioElement,
  gains?: number[],
): Promise<AnalyserNode | null> {
  const ready = ensureGraph();
  if (!ready) return null;
  const { ctx, node } = ready;
  if (gains) setAudioEqualizer(gains);
  let source = sourceByElement.get(element);
  if (!source) {
    try {
      source = ctx.createMediaElementSource(element);
      sourceByElement.set(element, source);
    } catch {
      return connectStreamAnalysis(element);
    }
  }
  if (currentSource && currentSource !== source) {
    try {
      currentSource.disconnect();
    } catch {
      /* already disconnected */
    }
  }
  const head = filters[0] ?? node;
  try {
    source.disconnect();
  } catch {
    /* not connected yet */
  }
  source.connect(head);
  if (pitchElement) preservePitch(pitchElement, pitchElement.playbackRate >= 0.5);
  pitchElement = null;
  pitchNode?.disconnect();
  currentSource = source;
  void configurePitchCorrection(element, element.playbackRate);
  if (ctx.state === "suspended") {
    try {
      await ctx.resume();
    } catch {
      /* autoplay policy */
    }
  }
  activeAnalyser = node;
  return node;
}

export async function connectStreamAnalysis(
  element: HTMLAudioElement,
): Promise<AnalyserNode | null> {
  if (typeof window === "undefined") return null;
  // If this element was already captured by createMediaElementSource, reuse its analyser.
  if (sourceByElement.has(element) && analyser) {
    if (context?.state === "suspended") {
      try {
        await context.resume();
      } catch {
        /* ignore */
      }
    }
    activeAnalyser = analyser;
    return analyser;
  }
  const capturable = element as CapturableMediaElement;
  const capture =
    typeof capturable.captureStream === "function"
      ? () => capturable.captureStream!()
      : typeof capturable.mozCaptureStream === "function"
        ? () => capturable.mozCaptureStream!()
        : null;
  if (!capture) return null;
  const Ctor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!Ctor) return null;
  if (!streamContext) streamContext = new Ctor({ latencyHint: "playback" });
  if (!streamAnalyser) {
    streamAnalyser = streamContext.createAnalyser();
    streamAnalyser.fftSize = 1024;
    streamAnalyser.smoothingTimeConstant = 0.8;
    streamAnalyser.minDecibels = -88;
    streamAnalyser.maxDecibels = -12;
    // Connect analyser through a zero-gain sink to destination so Chromium's
    // WebAudio engine actively pulls frames from MediaStreamAudioSourceNode.
    streamSinkGain = streamContext.createGain();
    streamSinkGain.gain.value = 0;
    streamAnalyser.connect(streamSinkGain);
    streamSinkGain.connect(streamContext.destination);
  }
  let streamSource = streamSourceByElement.get(element);
  if (!streamSource) {
    try {
      const mediaStream = capture();
      streamSource = streamContext.createMediaStreamSource(mediaStream);
      streamSource.connect(streamAnalyser);
      streamSourceByElement.set(element, streamSource);
    } catch {
      return null;
    }
  }
  if (streamContext.state === "suspended") {
    try {
      await streamContext.resume();
    } catch {
      /* ignore */
    }
  }
  activeAnalyser = streamAnalyser;
  return streamAnalyser;
}

export function setAudioEqualizer(gains: number[]): void {
  if (!filters.length) ensureGraph();
  filters.forEach((f, idx) => {
    const raw = Number(gains[idx] ?? 0);
    const clamped = Math.max(-12, Math.min(12, Number.isFinite(raw) ? raw : 0));
    f.gain.value = clamped;
  });
}

export function getAudioAnalyser(): AnalyserNode | null {
  return activeAnalyser ?? analyser ?? streamAnalyser;
}

export function currentAudioAnalyser(): AnalyserNode | null {
  return activeAnalyser ?? analyser ?? streamAnalyser;
}

export function isElementCapturedByEq(element: HTMLMediaElement): boolean {
  return sourceByElement.has(element);
}

export async function detachEqContext(): Promise<void> {
  if (currentSource) {
    try {
      currentSource.disconnect();
    } catch {
      /* ignore */
    }
    currentSource = null;
  }
  if (context && context.state === "running") {
    try {
      await context.suspend();
    } catch {
      /* ignore */
    }
  }
  if (activeAnalyser === analyser) {
    activeAnalyser = streamAnalyser;
  }
}

export function releaseAudioAnalysis(): void {
  activeAnalyser = null;
}

export async function connectRemoteProbe(url: string): Promise<AnalyserNode | null> {
  if (!url) return null;
  try {
    if (!probeAudio) {
      probeAudio = new Audio();
      probeAudio.crossOrigin = "anonymous";
      probeAudio.muted = true;
      probeAudio.preload = "auto";
    }
    probeAudio.src = url;
    const node = await connectStreamAnalysis(probeAudio);
    void probeAudio.play().catch(() => undefined);
    return node;
  } catch {
    return null;
  }
}

export function pauseRemoteProbe(): void {
  if (probeAudio) {
    try {
      probeAudio.pause();
    } catch {
      /* ignore */
    }
  }
}

export function seekRemoteProbe(seconds: number): void {
  if (probeAudio && Number.isFinite(seconds)) {
    try {
      probeAudio.currentTime = Math.max(0, seconds);
    } catch {
      /* ignore */
    }
  }
}

export async function closeAudioAnalysis(): Promise<void> {
  pitchGeneration++;
  pitchElement = null;
  pitchNode?.disconnect();
  pitchNode = null;
  pitchLoad = null;
  pauseRemoteProbe();
  if (currentSource) {
    try {
      currentSource.disconnect();
    } catch {
      /* ignore */
    }
    currentSource = null;
  }
  if (context) {
    try {
      await context.close();
    } catch {
      /* ignore */
    }
    context = null;
    analyser = null;
    filters = [];
    smoothingFilter = null;
    effectsGraph = null;
    masterGain = null;
  }
  if (streamContext) {
    try {
      await streamContext.close();
    } catch {
      /* ignore */
    }
    streamContext = null;
    streamAnalyser = null;
    streamSinkGain = null;
  }
  activeAnalyser = null;
}
