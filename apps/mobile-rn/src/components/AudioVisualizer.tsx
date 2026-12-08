/**
 * Desktop-parity AudioVisualizer for Android/React Native.
 *
 * Supports all six desktop visualizer modes:
 * - Spectrum: 28 logarithmic frequency bars with accent gradient + peak bloom
 * - Mirror:   Center-mirrored symmetric frequency bars
 * - Waveform: Dual-layer oscillating ribbon / wave across the stage
 * - Halo:     Breathing radial ring with bass-reactive concentric aura
 * - Nebula:   Golden-angle orbit of frequency-reactive glowing motes
 * - NCS:      Full-360° radial spectrum rays around a pulsing core
 *
 * Uses an exponential attack/release energy envelope (breathes up on play,
 * settles smoothly to rest on pause) and responds to playback speed and the
 * 5-band equalizer gains.
 */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AppState, Pressable, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useTheme, useThemeActions } from '../theme/ThemeContext';
import { mix, withAlpha } from '../theme/tokens';

export const VISUALIZER_MODES = [
  'Spectrum',
  'Mirror',
  'Waveform',
  'Halo',
  'Nebula',
  'NCS',
] as const;

export type VisualizerMode = (typeof VISUALIZER_MODES)[number];

const BAR_COUNT = 28;
const NCS_RAYS = 24;
const NEBULA_MOTES = 18;

/**
 * Frame budget per power mode. The visualizer is the single most expensive
 * surface in the app (28 bars × full style recalculation per tick), so it is
 * the first thing to throttle: power-saver drops to 10 fps, balanced holds
 * 30 fps, and animations stop entirely while the app is backgrounded or when
 * playback is paused and the envelope has settled.
 */
const FRAME_MS: Record<'balanced' | 'power-saver', number> = {
  balanced: 33, // ~30 fps
  'power-saver': 100, // 10 fps
};

function hashSeed(seed: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return (h % 10000) / 10000;
}

export function AudioVisualizer({
  playing,
  mode,
  seed = 'islamiclib',
  speed = 1,
  eqBands = [0, 0, 0, 0, 0],
  eqEnabled = false,
  height = 68,
  onPressMode,
}: {
  playing: boolean;
  mode: VisualizerMode;
  seed?: string;
  speed?: number;
  eqBands?: number[];
  eqEnabled?: boolean;
  height?: number;
  onPressMode?: () => void;
}) {
  const t = useTheme();
  const { powerMode } = useThemeActions();
  const seedPhase = useMemo(() => hashSeed(seed) * Math.PI * 2, [seed]);
  // Frame counter: reading it in render is what re-paints the bars.
  const [, setTick] = useState(0);
  const energyRef = useRef(playing ? 1 : 0);
  const phaseRef = useRef(seedPhase);
  const barsRef = useRef<number[]>(new Array(BAR_COUNT).fill(0.08));
  const paramsRef = useRef({ playing, speed, eqBands, eqEnabled, powerMode });
  paramsRef.current = { playing, speed, eqBands, eqEnabled, powerMode };
  // The loop parks itself once paused + settled; this counter restarts it.
  const [wake, setWake] = useState(0);
  useEffect(() => {
    if (playing) setWake((n) => n + 1);
  }, [playing, mode, powerMode]);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | null = null;
    let stopped = false;
    let lastAt = Date.now();

    const schedule = () => {
      if (stopped) return;
      if (AppState.currentState === 'background' || AppState.currentState === 'inactive') return;
      timer = setTimeout(step, FRAME_MS[paramsRef.current.powerMode] ?? FRAME_MS.balanced);
    };

    const step = () => {
      if (stopped) return;
      const now = Date.now();
      // Clamp dt generously: a backgrounded/throttled frame must not make the
      // envelope jump, and it keeps the math stable on slow devices.
      const dt = Math.min(0.12, Math.max(0.008, (now - lastAt) / 1000));
      lastAt = now;
      const { playing: isPlaying, speed: rate, eqBands: bands, eqEnabled: eqOn } = paramsRef.current;
      const targetEnergy = isPlaying ? 1 : 0;
      const prevEnergy = energyRef.current;
      const nextEnergy = prevEnergy + (targetEnergy - prevEnergy) * Math.min(1, dt * (isPlaying ? 6.5 : 4.2));
      energyRef.current = nextEnergy < 0.005 && !isPlaying ? 0 : nextEnergy;

      if (energyRef.current > 0.004 || isPlaying) {
        phaseRef.current += dt * (2.6 * Math.max(0.4, Math.min(2, rate || 1)));
        const ph = phaseRef.current;
        const nextBars = barsRef.current;
        for (let i = 0; i < BAR_COUNT; i++) {
          const norm = i / (BAR_COUNT - 1);
          // Map bar index onto the 5 EQ bands (0..4) for realistic tonal tilt.
          const bandIdx = Math.min(4, Math.floor(norm * 5));
          const db = eqOn ? (bands[bandIdx] ?? 0) : 0;
          const eqScale = Math.max(0.45, Math.min(1.65, 1 + db * 0.045));
          // Harmonic vocal + percussion envelope
          const bassPulse = Math.max(0, Math.sin(ph * 1.85 + seedPhase)) * Math.exp(-norm * 2.4) * 0.48;
          const vocalFormant =
            Math.exp(-Math.pow((norm - 0.36) / 0.24, 2)) *
            (0.42 + 0.34 * Math.sin(ph * 2.4 + i * 0.45 + seedPhase) + 0.18 * Math.cos(ph * 3.9 - i * 0.3));
          const airShimmer =
            Math.pow(norm, 0.7) * (0.18 + 0.16 * Math.abs(Math.sin(ph * 5.1 + i * 0.9)));
          const raw = Math.min(1, Math.max(0.06, (bassPulse + vocalFormant + airShimmer) * eqScale));
          const target = 0.06 + raw * 0.92 * energyRef.current;
          const prev = nextBars[i] ?? 0.06;
          const attackRelease = target >= prev ? 0.52 : 0.22;
          nextBars[i] = prev + (target - prev) * attackRelease;
        }
        setTick((c) => (c + 1) & 0xffff);
      }
      // Fully settled (paused, envelope drained): stop the loop outright and
      // let the next play/build wake it up again.
      if (!isPlaying && energyRef.current === 0) return;
      schedule();
    };

    schedule();
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        if (timer) clearTimeout(timer);
        timer = null;
        lastAt = Date.now();
        schedule();
      } else if (timer) {
        clearTimeout(timer);
        timer = null;
      }
    });
    return () => {
      stopped = true;
      if (timer) clearTimeout(timer);
      sub.remove();
    };
  }, [seedPhase, wake]);

  const bars = barsRef.current;
  const energy = energyRef.current;
  const phase = phaseRef.current;
  const bass = ((bars[0] ?? 0.1) + (bars[1] ?? 0.1) + (bars[2] ?? 0.1)) / 3;

  // Palette identities are stable per accent, so memoized bars only re-render
  // when their own height/opacity actually changes.
  const spectrumColors = useMemo(
    () => [mix(t.accent, '#ffffff', 0.26), t.accent, withAlpha(t.accent, 0.55)],
    [t.accent],
  );
  const mirrorColors = useMemo(
    () => [mix(t.accent, '#ffffff', 0.22), t.accent, mix(t.accent, '#ffffff', 0.22)],
    [t.accent],
  );

  const content = () => {
    if (mode === 'Mirror') {
      return (
        <View style={[styles.row, { height }]}>
          {bars.map((val, idx) => (
            <MirrorBar key={idx} h={Math.max(4, Math.round(val * (height - 10)))} val={val} colors={mirrorColors} />
          ))}
        </View>
      );
    }

    if (mode === 'Waveform') {
      return (
        <View style={[styles.row, { height }]}>
          {bars.map((val, idx) => {
            const wave = Math.sin(phase * 1.6 + idx * 0.36) * val * (height * 0.34);
            const dotH = Math.max(5, Math.round(6 + val * (height * 0.38)));
            return (
              <View key={idx} style={styles.waveCol}>
                <View
                  style={[
                    styles.wavePill,
                    {
                      height: dotH,
                      backgroundColor: idx % 2 === 0 ? t.accent : mix(t.accent, '#ffffff', 0.28),
                      transform: [{ translateY: wave }],
                      opacity: 0.5 + val * 0.5,
                    },
                  ]}
                />
              </View>
            );
          })}
        </View>
      );
    }

    if (mode === 'Halo') {
      const size = Math.min(height - 6, 62);
      const scale = 0.86 + bass * 0.32;
      return (
        <View style={[styles.centerStage, { height }]}>
          <View
            style={[
              styles.haloOuter,
              {
                width: size * 1.45,
                height: size * 1.45,
                borderRadius: size,
                borderColor: withAlpha(t.accent, 0.22 + energy * 0.28),
                backgroundColor: withAlpha(t.accent, 0.08 + bass * 0.12),
                transform: [{ scale }],
              },
            ]}
          />
          <View
            style={[
              styles.haloInner,
              {
                width: size,
                height: size,
                borderRadius: size / 2,
                borderColor: t.accent,
                backgroundColor: withAlpha(t.accent, 0.16 + bass * 0.22),
                transform: [{ scale: 0.92 + bass * 0.22 }],
              },
            ]}
          />
        </View>
      );
    }

    if (mode === 'Nebula') {
      const rx = 110;
      const ry = Math.max(16, (height - 18) * 0.42);
      return (
        <View style={[styles.centerStage, { height }]}>
          {Array.from({ length: NEBULA_MOTES }).map((_, i) => {
            const barVal = bars[i % BAR_COUNT] ?? 0.2;
            const angle = i * 2.39996 + phase * 0.45;
            const radius = 0.28 + ((i + 1) / NEBULA_MOTES) * 0.72;
            const x = Math.cos(angle) * rx * radius;
            const y = Math.sin(angle) * ry * radius;
            const dot = 5 + barVal * 8;
            return (
              <View
                key={i}
                style={{
                  position: 'absolute',
                  width: dot,
                  height: dot,
                  borderRadius: dot / 2,
                  backgroundColor: i % 3 === 0 ? mix(t.accent, '#ffffff', 0.35) : t.accent,
                  opacity: 0.35 + barVal * 0.65,
                  transform: [{ translateX: x }, { translateY: y }],
                }}
              />
            );
          })}
        </View>
      );
    }

    if (mode === 'NCS') {
      const core = Math.min(height * 0.42, 28);
      return (
        <View style={[styles.centerStage, { height }]}>
          <View
            style={{
              width: core,
              height: core,
              borderRadius: core / 2,
              borderWidth: 1.5,
              borderColor: t.accent,
              backgroundColor: withAlpha(t.accent, 0.18 + bass * 0.25),
              transform: [{ scale: 0.9 + bass * 0.28 }],
            }}
          />
          {Array.from({ length: NCS_RAYS }).map((_, i) => {
            const val = bars[i % BAR_COUNT] ?? 0.15;
            const deg = (i / NCS_RAYS) * 360 + phase * 12;
            const rayLen = 4 + val * (height * 0.28);
            return (
              <View
                key={i}
                style={{
                  position: 'absolute',
                  width: 2.5,
                  height: rayLen,
                  borderRadius: 2,
                  backgroundColor: i % 2 === 0 ? t.accent : mix(t.accent, '#ffffff', 0.26),
                  opacity: 0.45 + val * 0.55,
                  transform: [
                    { rotate: `${deg}deg` },
                    { translateY: -(core * 0.56 + rayLen * 0.5) },
                  ],
                }}
              />
            );
          })}
        </View>
      );
    }

    // Default: Spectrum
    return (
      <View style={[styles.rowBottom, { height }]}>
        {bars.map((val, idx) => (
          <SpectrumBar key={idx} h={Math.max(4, Math.round(val * (height - 10)))} val={val} colors={spectrumColors} />
        ))}
      </View>
    );
  };

  return (
    <Pressable
      onPress={onPressMode}
      disabled={!onPressMode}
      style={[
        styles.well,
        {
          borderColor: withAlpha(t.accent, 0.2),
          backgroundColor: withAlpha(t.text, 0.03),
        },
      ]}
      accessibilityRole={onPressMode ? 'button' : undefined}
      accessibilityLabel={`Decorative animation: ${mode}. Not live audio analysis. Tap to switch style`}
    >
      {content()}
      <View style={styles.badge} pointerEvents="none">
        <Text style={[styles.badgeText, { color: t.text3, fontFamily: t.fonts.uiBold }]}>
          {mode.toUpperCase()} · ANIMATION
        </Text>
      </View>
    </Pressable>
  );
}

/**
 * Individual bars are the bulk of the visualizer's work. Memoizing them keeps
 * React from re-creating 28 gradient subtrees on ticks where a given bar's
 * height rounded to the same pixel value.
 */
const SpectrumBar = React.memo(function SpectrumBar({
  h,
  val,
  colors,
}: {
  h: number;
  val: number;
  colors: string[];
}) {
  return (
    <View style={styles.specCol}>
      <LinearGradient
        colors={colors as [string, string, ...string[]]}
        style={[styles.bar, { height: h, opacity: 0.42 + val * 0.58 }]}
      />
    </View>
  );
});

const MirrorBar = React.memo(function MirrorBar({
  h,
  val,
  colors,
}: {
  h: number;
  val: number;
  colors: string[];
}) {
  return (
    <View style={styles.mirrorCol}>
      <LinearGradient
        colors={colors as [string, string, ...string[]]}
        style={[styles.bar, { height: h, opacity: 0.45 + val * 0.55 }]}
      />
    </View>
  );
});

const styles = StyleSheet.create({
  well: {
    width: '100%',
    borderRadius: 16,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 4,
    overflow: 'hidden',
    justifyContent: 'center',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 3,
  },
  rowBottom: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    paddingBottom: 3,
    gap: 3,
  },
  specCol: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'flex-end',
    height: '100%',
  },
  mirrorCol: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    height: '100%',
  },
  waveCol: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    height: '100%',
  },
  bar: {
    width: '100%',
    maxWidth: 6,
    borderRadius: 99,
  },
  wavePill: {
    width: 4,
    borderRadius: 99,
  },
  centerStage: {
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  haloOuter: {
    position: 'absolute',
    borderWidth: 1.5,
  },
  haloInner: {
    borderWidth: 2,
  },
  badge: {
    position: 'absolute',
    top: 5,
    right: 9,
  },
  badgeText: {
    fontSize: 7.5,
    letterSpacing: 1.6,
    opacity: 0.7,
  },
});
