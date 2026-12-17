const FREQUENCIES = [60, 250, 1000, 4000, 12000];
let context: AudioContext | null = null;
let sourceElement: HTMLAudioElement | null = null;
let filters: BiquadFilterNode[] = [];

/** WebView DSP for imported recordings. Network/catalog audio uses Media3's native EQ. */
export function setWebEqualizer(element: HTMLAudioElement, gains: number[], enabled: boolean): boolean {
  try {
    if (!context || sourceElement !== element) {
      context?.close().catch(() => undefined);
      context = new AudioContext();
      sourceElement = element;
      const source = context.createMediaElementSource(element);
      filters = FREQUENCIES.map((frequency) => {
        const filter = context!.createBiquadFilter();
        filter.type = 'peaking'; filter.frequency.value = frequency; filter.Q.value = 0.8;
        return filter;
      });
      let previous: AudioNode = source;
      for (const filter of filters) { previous.connect(filter); previous = filter; }
      previous.connect(context.destination);
    }
    filters.forEach((filter, index) => {
      filter.gain.setTargetAtTime(enabled ? (gains[index] ?? 0) : 0, context!.currentTime, 0.045);
    });
    if (context.state === 'suspended') void context.resume().catch(() => undefined);
    return true;
  } catch { return false; }
}

export function resumeWebAudio(): void { if (context?.state === 'suspended') void context.resume().catch(() => undefined); }
