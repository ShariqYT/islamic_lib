/**
 * Android player visualizer. The six modes mirror the desktop player and run
 * from Reanimated frame callbacks so drawing follows Android's Choreographer
 * cadence (including 90/120 Hz displays) without repainting the React tree.
 *
 * This is intentionally a decorative, synthesized visualizer. It does not
 * sample the microphone or claim to analyze the audio signal.
 */
import React, { memo, useCallback, useEffect, useMemo, useRef } from 'react';
import { AppState, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useFrameCallback,
  useSharedValue,
  type SharedValue,
} from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import { useTheme, useThemeActions } from '../theme/ThemeContext';
import { mix, withAlpha } from '../theme/tokens';
import { useReducedMotion } from '../accessibility/useReducedMotion';

export const VISUALIZER_MODES = ['Spectrum', 'Mirror', 'Waveform', 'Halo', 'Nebula', 'NCS'] as const;
export type VisualizerMode = (typeof VISUALIZER_MODES)[number];

const BAR_COUNT = 32;
const WAVE_COUNT = 48;
const NEBULA_MOTES = 26;
const NCS_RAYS = 56;

function hashSeed(seed: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return (h % 10000) / 10000;
}

function syntheticBar(index: number, phase: number, energy: number, bands: number[], enabled: boolean) {
  'worklet';
  const norm = index / (BAR_COUNT - 1);
  const band = Math.min(4, Math.floor(norm * 5));
  const db = enabled ? (bands[band] ?? 0) : 0;
  const eqScale = Math.max(0.45, Math.min(1.65, 1 + db * 0.045));
  const bassPulse = Math.max(0, Math.sin(phase * 1.85 + 0.4)) * Math.exp(-norm * 2.4) * 0.48;
  const vocalFormant = Math.exp(-Math.pow((norm - 0.36) / 0.24, 2)) * (
    0.42 + 0.34 * Math.sin(phase * 2.4 + index * 0.45) + 0.18 * Math.cos(phase * 3.9 - index * 0.3)
  );
  const airShimmer = Math.pow(norm, 0.7) * (0.18 + 0.16 * Math.abs(Math.sin(phase * 5.1 + index * 0.9)));
  const raw = Math.min(1, Math.max(0.06, (bassPulse + vocalFormant + airShimmer) * eqScale));
  return 0.045 + raw * 0.9 * energy;
}

function useMotionValues({
  playing,
  speed,
  eqBands,
  eqEnabled,
  seedPhase,
}: {
  playing: boolean;
  speed: number;
  eqBands: number[];
  eqEnabled: boolean;
  seedPhase: number;
}) {
  const energy = useSharedValue(playing ? 1 : 0);
  const targetEnergy = useSharedValue(playing ? 1 : 0);
  const phase = useSharedValue(seedPhase);
  const playbackRate = useSharedValue(speed);
  const bands = useSharedValue([...eqBands]);
  const eqOn = useSharedValue(eqEnabled);
  const frameDebt = useSharedValue(0);
  const settlingRef = useRef(playing);
  const { powerMode } = useThemeActions();
  const reducedMotion = useReducedMotion();
  const powerSaver = powerMode === 'power-saver';

  useEffect(() => {
    targetEnergy.value = playing ? 1 : 0;
    playbackRate.value = speed;
    bands.value = [...eqBands];
    eqOn.value = eqEnabled;
    if (playing) settlingRef.current = true;
  }, [playing, speed, eqBands, eqEnabled, targetEnergy, playbackRate, bands, eqOn]);

  const callback = useCallback((frameInfo: { timeSincePreviousFrame: number | null; timestamp: number }) => {
    'worklet';
    const elapsedMs = Math.min(50, Math.max(1, frameInfo.timeSincePreviousFrame ?? 16.667));
    if (powerSaver) {
      frameDebt.value += elapsedMs;
      if (frameDebt.value < 66) return;
      frameDebt.value %= 66;
    }
    const dt = elapsedMs / 1000;
    const target = targetEnergy.value;
    const rate = target > energy.value ? 6.5 : 4.2;
    energy.value += (target - energy.value) * (1 - Math.exp(-rate * dt));
    if (!target && energy.value < 0.004) energy.value = 0;
    if (target || energy.value > 0) {
      phase.value += dt * (2.6 * Math.max(0.4, Math.min(2, playbackRate.value || 1)));
    }
  }, [energy, targetEnergy, phase, playbackRate, frameDebt, powerSaver]);
  const frameCallback = useFrameCallback(callback, false);

  useEffect(() => {
    let settleTimer: ReturnType<typeof setTimeout> | null = null;
    if (settleTimer) clearTimeout(settleTimer);
    if (reducedMotion) {
      energy.value = playing ? 1 : 0;
      settlingRef.current = playing;
      frameCallback.setActive(false);
      return;
    }
    if (AppState.currentState !== 'active') {
      frameCallback.setActive(false);
      return;
    }
    frameCallback.setActive(true);
    if (!playing) {
      settleTimer = setTimeout(() => {
        settlingRef.current = false;
        frameCallback.setActive(false);
      }, 1500);
    }
    return () => {
      if (settleTimer) clearTimeout(settleTimer);
    };
  }, [playing, powerSaver, reducedMotion, frameCallback, energy]);

  useEffect(() => {
    let resumeTimer: ReturnType<typeof setTimeout> | null = null;
    const subscription = AppState.addEventListener('change', (state) => {
      if (state !== 'active') frameCallback.setActive(false);
      else if (!reducedMotion) {
        frameCallback.setActive(true);
        if (!playing) {
          if (resumeTimer) clearTimeout(resumeTimer);
          resumeTimer = setTimeout(() => frameCallback.setActive(false), 1500);
        }
      }
    });
    return () => {
      if (resumeTimer) clearTimeout(resumeTimer);
      subscription.remove();
    };
  }, [frameCallback, reducedMotion, playing]);

  useEffect(() => {
    phase.value = seedPhase;
  }, [seedPhase, phase]);

  return { phase, energy, bands, eqOn };
}

function SpectrumBar({ index, height, phase, energy, bands, eqOn, color }: {
  index: number; height: number; phase: SharedValue<number>; energy: SharedValue<number>;
  bands: SharedValue<number[]>; eqOn: SharedValue<boolean>; color: string;
}) {
  const animatedStyle = useAnimatedStyle(() => ({
    height: Math.max(3, syntheticBar(index, phase.value, energy.value, bands.value, eqOn.value) * (height - 8)),
    opacity: 0.42 + syntheticBar(index, phase.value, energy.value, bands.value, eqOn.value) * 0.58,
  }), [index, height]);
  return (
    <View style={styles.barColumn}>
      <Animated.View style={[styles.bar, animatedStyle]}>
        <LinearGradient colors={[mix(color, '#ffffff', 0.26), color, withAlpha(color, 0.55)]} style={StyleSheet.absoluteFill} />
      </Animated.View>
    </View>
  );
}

const MemoSpectrumBar = memo(SpectrumBar);

function WavePill({ index, height, phase, energy, color }: {
  index: number; height: number; phase: SharedValue<number>; energy: SharedValue<number>; color: string;
}) {
  const style = useAnimatedStyle(() => {
    const norm = index / (WAVE_COUNT - 1);
    const envelope = Math.sin(norm * Math.PI);
    const amplitude = (height * 0.34) * (0.22 + energy.value * 0.78);
    return {
      height: 4 + energy.value * 10,
      opacity: 0.32 + energy.value * 0.55,
      transform: [{ translateY: Math.sin(phase.value * 2.1 + norm * 24) * amplitude * envelope }],
    };
  }, [index, height]);
  return <Animated.View style={[styles.wavePill, { backgroundColor: index % 2 ? mix(color, '#ffffff', 0.28) : color }, style]} />;
}

function Halo({ phase, energy, color, height }: {
  phase: SharedValue<number>; energy: SharedValue<number>; color: string; height: number;
}) {
  const outer = useAnimatedStyle(() => ({
    opacity: 0.2 + energy.value * 0.38,
    transform: [{ scale: 0.94 + energy.value * 0.13 + Math.sin(phase.value * 1.4) * 0.035 * energy.value }],
  }));
  const inner = useAnimatedStyle(() => ({
    opacity: 0.5 + energy.value * 0.45,
    transform: [{ scale: 0.92 + energy.value * 0.22 + Math.sin(phase.value * 2) * 0.025 }],
  }));
  const size = Math.min(height * 0.72, 74);
  return <View style={[styles.centerStage, { height }]}>
    <Animated.View style={[styles.haloOuter, { width: size * 1.55, height: size * 1.55, borderRadius: size, borderColor: withAlpha(color, 0.42), backgroundColor: withAlpha(color, 0.08) }, outer]} />
    <Animated.View style={[styles.haloInner, { width: size, height: size, borderRadius: size / 2, borderColor: color, backgroundColor: withAlpha(color, 0.22) }, inner]} />
  </View>;
}

function NebulaMote({ index, width, height, phase, energy, color }: {
  index: number; width: number; height: number; phase: SharedValue<number>; energy: SharedValue<number>; color: string;
}) {
  const style = useAnimatedStyle(() => {
    const angle = index * 2.399963 + phase.value * 0.42;
    const radius = (0.12 + ((index + 1) / NEBULA_MOTES) * 0.82) * (0.74 + energy.value * 0.26);
    const reach = Math.min(width, height) * 0.46;
    const pulse = 1 + Math.sin(phase.value * 2 + index * 1.1) * 0.12 * energy.value;
    return {
      opacity: 0.28 + energy.value * (0.36 + (index % 4) * 0.09),
      transform: [
        { translateX: Math.cos(angle) * reach * radius },
        { translateY: Math.sin(angle) * reach * radius },
        { scale: pulse },
      ],
    };
  }, [index, width, height]);
  const diameter = 3.5 + (index % 4) * 1.3;
  return <Animated.View style={[styles.mote, { width: diameter, height: diameter, borderRadius: diameter / 2, backgroundColor: index % 3 === 0 ? mix(color, '#ffffff', 0.36) : color }, style]} />;
}

function NcsRay({ index, phase, energy, height, color }: {
  index: number; phase: SharedValue<number>; energy: SharedValue<number>; height: number; color: string;
}) {
  const core = Math.min(height * 0.24, 28);
  const maxSpike = height * 0.24;
  const angle = (index / NCS_RAYS) * 360;
  const style = useAnimatedStyle(() => {
    const sample = 0.16 + 0.47 * Math.abs(Math.sin(phase.value * 1.6 + index * 0.23)) + 0.2 * Math.max(0, Math.sin(phase.value * 2.3 + index * 0.07));
    const spike = Math.max(2, sample * maxSpike * (0.28 + energy.value * 0.72));
    return {
      height: spike,
      opacity: 0.32 + sample * 0.54,
      transform: [{ rotate: `${angle + phase.value * 3}deg` }, { translateY: -(core + spike / 2) }],
    };
  }, [index, height, core, maxSpike]);
  return <Animated.View style={[styles.ray, { backgroundColor: index % 2 ? mix(color, '#ffffff', 0.3) : color }, style]} />;
}

function NcsCore({ phase, energy, height, color }: {
  phase: SharedValue<number>; energy: SharedValue<number>; height: number; color: string;
}) {
  const style = useAnimatedStyle(() => ({
    transform: [{ scale: 0.94 + energy.value * 0.24 + Math.sin(phase.value * 1.7) * 0.025 }],
  }), [height]);
  return <Animated.View style={[styles.ncsCore, { width: height * 0.36, height: height * 0.36, borderRadius: height * 0.2, borderColor: color, backgroundColor: withAlpha(color, 0.17) }, style]} />;
}

export function AudioVisualizer({
  playing,
  mode,
  seed = 'islamiclib',
  speed = 1,
  eqBands = [0, 0, 0, 0, 0],
  eqEnabled = false,
  height = 112,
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
  const { width: windowWidth } = useWindowDimensions();
  const seedPhase = useMemo(() => hashSeed(seed) * Math.PI * 2, [seed]);
  const { phase, energy, bands, eqOn } = useMotionValues({ playing, speed, eqBands, eqEnabled, seedPhase });
  const stageWidth = Math.min(windowWidth - 42, 620);
  const colors = useMemo(() => [mix(t.accent, '#ffffff', 0.26), t.accent, withAlpha(t.accent, 0.55)], [t.accent]);

  const content = () => {
    if (mode === 'Halo') return <Halo phase={phase} energy={energy} color={t.accent} height={height} />;
    if (mode === 'Nebula') return <View style={[styles.centerStage, { height }]}>
      {Array.from({ length: NEBULA_MOTES }, (_, index) => <NebulaMote key={index} index={index} width={stageWidth} height={height} phase={phase} energy={energy} color={t.accent} />)}
    </View>;
    if (mode === 'NCS') return <View style={[styles.centerStage, { height }]}>
      <NcsCore phase={phase} energy={energy} height={height} color={t.accent} />
      {Array.from({ length: NCS_RAYS }, (_, index) => <NcsRay key={index} index={index} phase={phase} energy={energy} height={height} color={t.accent} />)}
    </View>;
    if (mode === 'Waveform') return <View style={[styles.row, { height }]}>
      {Array.from({ length: WAVE_COUNT }, (_, index) => <View key={index} style={styles.waveColumn}><WavePill index={index} height={height} phase={phase} energy={energy} color={t.accent} /></View>)}
    </View>;
    return <View style={[mode === 'Mirror' ? styles.row : styles.rowBottom, { height }]}>
      {Array.from({ length: BAR_COUNT }, (_, index) => <MemoSpectrumBar key={index} index={index} height={height} phase={phase} energy={energy} bands={bands} eqOn={eqOn} color={colors[index % colors.length] ?? t.accent} />)}
    </View>;
  };

  return (
    <Pressable
      onPress={onPressMode}
      disabled={!onPressMode}
      style={[styles.well, { minHeight: height, borderColor: withAlpha(t.accent, 0.22), backgroundColor: withAlpha(t.text, 0.025) }]}
      accessibilityRole={onPressMode ? 'button' : undefined}
      accessibilityLabel={`Decorative animation: ${mode}. Not live audio analysis. Tap to switch style`}
      accessibilityHint={onPressMode ? 'Changes the visualizer style' : undefined}
    >
      <View pointerEvents="none">{content()}</View>
      <View style={styles.badge} pointerEvents="none"><Text style={[styles.badgeText, { color: t.text3, fontFamily: t.fonts.uiBold }]}>{mode.toUpperCase()} · ANIMATION</Text></View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  well: { width: '100%', borderRadius: 18, borderWidth: 1, paddingHorizontal: 9, paddingVertical: 7, overflow: 'hidden', justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 2 },
  rowBottom: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', paddingBottom: 5, gap: 2 },
  barColumn: { flex: 1, alignItems: 'center', justifyContent: 'flex-end', height: '100%' },
  bar: { width: '100%', maxWidth: 7, borderRadius: 99 },
  waveColumn: { flex: 1, alignItems: 'center', justifyContent: 'center', height: '100%' },
  wavePill: { width: 2.5, borderRadius: 99 },
  centerStage: { width: '100%', alignItems: 'center', justifyContent: 'center', overflow: 'visible' },
  haloOuter: { position: 'absolute', borderWidth: 1.5 },
  haloInner: { borderWidth: 2 },
  mote: { position: 'absolute' },
  ncsCore: { position: 'absolute', borderWidth: 1.5 },
  ray: { position: 'absolute', top: '50%', width: 2, borderRadius: 2 },
  badge: { position: 'absolute', top: 6, right: 9 },
  badgeText: { fontSize: 7.5, letterSpacing: 1.6, opacity: 0.72 },
});
