let context: AudioContext | null = null;
let analyser: AnalyserNode | null = null;
let connectedAudio: HTMLAudioElement | null = null;
let equalizerFilters: BiquadFilterNode[] = [];
let equalizerValues = [0, 0, 0, 0, 0];
const EQUALIZER_FREQUENCIES = [60, 250, 1000, 4000, 12000];
// 1024-point FFT -> 512 bins, ~47 Hz/bin at 48 kHz, so kick and bass land in
// the first bins where they were invisible at 128 (375 Hz/bin).
const FFT_SIZE = 1024;
const SMOOTHING = 0.78;

export function isElementCapturedByEq(audio: HTMLAudioElement | null): boolean {
  return Boolean(audio && connectedAudio === audio);
}

export async function detachEqContext(): Promise<void> {
  const old = context;
  context = null;
  analyser = null;
  connectedAudio = null;
  equalizerFilters = [];
  if (old && old.state !== "closed") {
    await old.close().catch(() => undefined);
  }
}

/** Connects the playback element through the 5-band EQ + analyser graph. */
export async function connectAudioAnalysis(
  audio: HTMLAudioElement,
  bands = equalizerValues,
): Promise<AnalyserNode | null> {
  setAudioEqualizer(bands);
  const AudioContextCtor = window.AudioContext;
  if (!AudioContextCtor) return null;
  try {
    if (connectedAudio !== audio) {
      if (context) await context.close().catch(() => undefined);
      context = new AudioContextCtor({ latencyHint: "playback" });
      const active = context;
      analyser = active.createAnalyser();
      analyser.fftSize = FFT_SIZE;
      analyser.smoothingTimeConstant = SMOOTHING;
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

// --- Tap path -----------------------------------------------------------
// Taps the <audio> element's output via captureStream() so the element keeps
// playing directly through Chromium's native hardware AudioRendererSink (full
// playback buffer, no 128-frame WebAudio pull starvation at non-1x speeds),
// while the visualizer still receives a live 1024-point FFT analyser.
let tapContext: AudioContext | null = null;
let tapAnalyser: AnalyserNode | null = null;
let tapAudio: HTMLAudioElement | null = null;

type CaptureCapable = HTMLAudioElement & {
  captureStream?: () => MediaStream;
  mozCaptureStream?: () => MediaStream;
};

/** Analysis-only analyser that leaves native element output untouched. */
export async function connectStreamAnalysis(
  audio: HTMLAudioElement,
): Promise<AnalyserNode | null> {
  const target = audio as CaptureCapable;
  const capture = target.captureStream?.bind(target) ?? target.mozCaptureStream?.bind(target);
  if (!capture) return null;
  try {
    if (tapAudio !== audio || !tapContext || !tapAnalyser) {
      if (tapContext) await tapContext.close().catch(() => undefined);
      const active = new AudioContext({ latencyHint: "playback" });
      const created = active.createAnalyser();
      created.fftSize = FFT_SIZE;
      created.smoothingTimeConstant = SMOOTHING;
      const stream = capture();
      const source = active.createMediaStreamSource(stream);
      source.connect(created); // analysis only — never to destination
      tapContext = active;
      tapAnalyser = created;
      tapAudio = audio;
    }
    const active = tapContext;
    if (active.state === "suspended") await active.resume();
    return tapAnalyser;
  } catch {
    return null;
  }
}

// --- Remote probe path --------------------------------------------------
let probeContext: AudioContext | null = null;
let probeAnalyser: AnalyserNode | null = null;
let probeElement: HTMLAudioElement | null = null;
let probeUrl: string | null = null;

/** Attach (or reuse) the hidden CORS probe for a signed remote URL. */
export async function connectRemoteProbe(
  url: string,
): Promise<AnalyserNode | null> {
  const AudioContextCtor = window.AudioContext;
  if (!AudioContextCtor || !url) return null;
  try {
    if (probeElement && probeUrl === url && probeAnalyser) {
      if (probeContext && probeContext.state === "suspended") await probeContext.resume();
      await probeElement.play().catch(() => undefined);
      return probeAnalyser;
    }
    if (probeElement) {
      probeElement.pause();
      probeElement.removeAttribute("src");
    }
    if (probeContext && probeContext.state !== "closed") {
      await probeContext.close().catch(() => undefined);
    }
    const element = new Audio();
    element.crossOrigin = "anonymous";
    element.preload = "auto";
    element.src = url;
    const active = new AudioContextCtor({ latencyHint: "playback" });
    const created = active.createAnalyser();
    created.fftSize = FFT_SIZE;
    created.smoothingTimeConstant = SMOOTHING;
    const source = active.createMediaElementSource(element);
    source.connect(created); // dead-end graph: nobody hears the probe
    probeContext = active;
    probeAnalyser = created;
    probeElement = element;
    probeUrl = url;
    if (active.state === "suspended") await active.resume();
    await element.play().catch(() => undefined);
    return probeAnalyser;
  } catch {
    return null;
  }
}

/** Stop the probe element (network + decode) but keep the graph alive. */
export function pauseRemoteProbe() {
  probeElement?.pause();
}

export function currentAudioAnalyser(): AnalyserNode | null {
  return analyser ?? tapAnalyser ?? probeAnalyser;
}

export async function closeAudioAnalysis() {
  const old = context;
  const oldTap = tapContext;
  const oldProbe = probeContext;
  probeElement?.pause();
  probeElement = null;
  probeAnalyser = null;
  probeContext = null;
  probeUrl = null;
  context = null;
  analyser = null;
  connectedAudio = null;
  equalizerFilters = [];
  tapContext = null;
  tapAnalyser = null;
  tapAudio = null;
  if (old && old.state !== "closed") await old.close().catch(() => undefined);
  if (oldTap && oldTap.state !== "closed") await oldTap.close().catch(() => undefined);
  if (oldProbe && oldProbe.state !== "closed") await oldProbe.close().catch(() => undefined);
}
