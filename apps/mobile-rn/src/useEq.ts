/**
 * React binding for the Android equalizer — loads the persisted curve at
 * mount, keeps AsyncStorage in sync, applies to the native effect live.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  clampGain,
  eqAvailable,
  EQ_PRESETS,
  loadEq,
  matchPreset,
  saveEq,
  type EqSnapshot,
} from './eq';

export function useEq() {
  const [snapshot, setSnapshot] = useState<EqSnapshot | null>(null);
  const [available] = useState(() => eqAvailable());
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    loadEq(false).then((loaded) => {
      if (mounted.current) setSnapshot(loaded);
    });
    return () => {
      mounted.current = false;
    };
  }, []);

  const update = useCallback((next: EqSnapshot) => {
    setSnapshot(next);
    void saveEq(next);
  }, []);

  const setBand = useCallback((index: number, gain: number) => {
    setSnapshot((current) => {
      const base = current ?? { enabled: true, preset: 'Custom', bands: [0, 0, 0, 0, 0] };
      const bands = [...base.bands];
      bands[index] = clampGain(gain);
      const next = { ...base, enabled: true, bands, preset: matchPreset(bands) };
      void saveEq(next);
      return next;
    });
  }, []);

  const applyPreset = useCallback((name: string) => {
    setSnapshot((current) => {
      const preset = EQ_PRESETS.find((p) => p.name === name);
      const base = current ?? { enabled: true, preset: 'Flat', bands: [0, 0, 0, 0, 0] };
      const next = { ...base, enabled: true, preset: name, bands: preset ? [...preset.bands] : [...base.bands] };
      void saveEq(next);
      return next;
    });
  }, []);

  const setEnabled = useCallback((enabled: boolean) => {
    setSnapshot((current) => {
      const base = current ?? { enabled, preset: 'Flat', bands: [0, 0, 0, 0, 0] };
      const next = { ...base, enabled };
      void saveEq(next);
      return next;
    });
  }, []);

  const reset = useCallback(() => {
    const next = { enabled: true, preset: 'Flat', bands: [0, 0, 0, 0, 0] };
    setSnapshot(next);
    void saveEq(next);
  }, []);

  return { snapshot, available, setBand, applyPreset, setEnabled, reset };
}
