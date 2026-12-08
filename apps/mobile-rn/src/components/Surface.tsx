/**
 * Surface — material-aware card implementing all 9 desktop finishes.
 * soft · glass · acrylic · frost · clay · paper · prismatic · slate · walnut
 * (port of styles.css [data-material] rules).
 */
import React, { useMemo } from 'react';
import {
  Platform,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import { useTheme, useThemeActions } from '../theme/ThemeContext';
import { mix, withAlpha } from '../theme/tokens';

type Props = {
  children?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  contentStyle?: StyleProp<ViewStyle>;
  /** Corner radius (default 16, desktop settings-group radius). */
  radius?: number;
  /** Drop the outer border entirely. */
  borderless?: boolean;
};

/** Repeating wood-grain stops (transparent / dark line / transparent / light line). */
function walnutStops(): { colors: string[]; locations: number[] } {
  const colors: string[] = [];
  const locations: number[] = [];
  const period = 1 / 7;
  const push = (offset: number, color: string) => {
    colors.push(color);
    locations.push(Math.min(1, Math.max(0, offset)));
  };
  push(0, 'rgba(0,0,0,0)');
  for (let i = 0; i < 7; i++) {
    const base = i * period;
    push(base + period * 0.27, 'rgba(58,40,23,0.0)');
    push(base + period * 0.30, 'rgba(58,40,23,0.38)');
    push(base + period * 0.33, 'rgba(58,40,23,0.0)');
    push(base + period * 0.66, 'rgba(216,178,133,0.0)');
    push(base + period * 0.69, 'rgba(216,178,133,0.13)');
    push(base + period * 0.72, 'rgba(216,178,133,0.0)');
  }
  push(1, 'rgba(0,0,0,0)');
  // enforce strictly increasing locations
  for (let i = 1; i < locations.length; i++) {
    if (locations[i] <= locations[i - 1]) locations[i] = Math.min(1, locations[i - 1] + 0.001);
  }
  return { colors, locations };
}

const WALNUT = walnutStops();

export function Surface({ children, style, contentStyle, radius = 16, borderless = false }: Props) {
  const t = useTheme();
  // Blur is the most expensive surface treatment on Android (dimezis offscreen
  // capture per blurred frame). Power-saver swaps it for a solid tint so cards
  // stay legible without the GPU/CPU cost.
  const { powerMode } = useThemeActions();
  const allowBlur = powerMode !== 'power-saver';
  const material = t.material;
  const isLight = t.mode === 'light';

  const treatments = useMemo(() => {
    switch (material) {
      case 'soft':
        return {
          kind: 'solid' as const,
          bg: t.surface,
          border: t.line,
          shadow: { shadowColor: '#000', shadowOpacity: isLight ? 0.06 : 0.18, shadowRadius: 10, shadowOffset: { width: 0, height: 4 }, elevation: 1 },
        };
      case 'glass':
        return {
          kind: 'blur' as const,
          intensity: 26,
          tints: [withAlpha(t.text, 0.045)],
          border: withAlpha(t.text, 0.12),
          shadow: { shadowColor: '#000', shadowOpacity: isLight ? 0.05 : 0.28, shadowRadius: 12, shadowOffset: { width: 0, height: 6 }, elevation: 2 },
        };
      case 'acrylic':
        return {
          kind: 'blur' as const,
          intensity: 34,
          tints: [withAlpha(t.text, 0.05), withAlpha(t.accent, 0.05)],
          border: t.line,
          shadow: { shadowColor: '#000', shadowOpacity: isLight ? 0.05 : 0.28, shadowRadius: 12, shadowOffset: { width: 0, height: 6 }, elevation: 2 },
        };
      case 'frost':
        return {
          kind: 'blur' as const,
          intensity: 22,
          tints: [withAlpha('#9db8d8', 0.065)],
          border: withAlpha('#9db8d8', 0.18),
          shadow: { shadowColor: '#000', shadowOpacity: isLight ? 0.05 : 0.24, shadowRadius: 12, shadowOffset: { width: 0, height: 6 }, elevation: 2 },
        };
      case 'clay':
        return {
          kind: 'clay' as const,
          bg: t.surface,
          border: withAlpha(t.text, 0.12),
          shadow: { shadowColor: '#000', shadowOpacity: isLight ? 0.16 : 0.32, shadowRadius: 14, shadowOffset: { width: 0, height: 12 }, elevation: 4 },
        };
      case 'paper':
        return {
          kind: 'solid' as const,
          bg: t.bgElev,
          border: t.line,
          shadow: { shadowColor: '#000', shadowOpacity: 0, shadowRadius: 0, shadowOffset: { width: 0, height: 0 }, elevation: 0 },
        };
      case 'prismatic':
        return {
          kind: 'prismatic' as const,
          intensity: 22,
          fill: withAlpha(t.bgElev, 0.84),
          borderColors: [
            withAlpha(t.accent, 0.6),
            withAlpha('#8dd6c7', 0.48),
            withAlpha('#fa8baf', 0.45),
            withAlpha(t.accent, 0.55),
          ] as [string, string, ...string[]],
          shadow: { shadowColor: '#000', shadowOpacity: isLight ? 0.16 : 0.32, shadowRadius: 14, shadowOffset: { width: 0, height: 10 }, elevation: 3 },
        };
      case 'slate':
        return {
          kind: 'slate' as const,
          gradient: [mix(t.text, t.bgElev, 0.945), t.bgElev] as [string, string],
          border: withAlpha(t.text, 0.09),
          topLight: withAlpha(t.text, 0.14),
          shadow: { shadowColor: '#000', shadowOpacity: isLight ? 0.14 : 0.4, shadowRadius: 16, shadowOffset: { width: 0, height: 16 }, elevation: 4 },
        };
      case 'walnut':
        return {
          kind: 'walnut' as const,
          gradient: [mix('#5a4028', t.bgElev, 0.62), mix('#3f2c1c', t.bgElev, 0.6)] as [string, string],
          border: withAlpha('#d8b285', 0.22),
          topLight: withAlpha('#f0d4a8', 0.16),
          shadow: { shadowColor: '#000', shadowOpacity: isLight ? 0.18 : 0.45, shadowRadius: 16, shadowOffset: { width: 0, height: 14 }, elevation: 4 },
        };
    }
  }, [material, t, isLight]);

  const borderRadius = radius;

  if (treatments.kind === 'prismatic' && allowBlur) {
    return (
      <LinearGradient
        colors={treatments.borderColors}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={[styles.outer, { borderRadius: borderRadius + 1.5, padding: 1.25 }, treatments.shadow, style]}
      >
        <View style={[styles.fill, { borderRadius, backgroundColor: treatments.fill }, contentStyle]}>
          <BlurView
            {...blurProps}
            intensity={treatments.intensity}
            style={StyleSheet.absoluteFill}
          />
          <View style={[StyleSheet.absoluteFill, { backgroundColor: treatments.fill, borderRadius }]} pointerEvents="none" />
          {children}
        </View>
      </LinearGradient>
    );
  }

  if (treatments.kind === 'blur' && allowBlur) {
    return (
      <View
        style={[
          styles.outer,
          {
            borderRadius,
            borderWidth: borderless ? 0 : StyleSheet.hairlineWidth,
            borderColor: treatments.border,
            overflow: 'hidden',
          },
          treatments.shadow,
          style,
        ]}
      >
        <BlurView {...blurProps} intensity={treatments.intensity} style={StyleSheet.absoluteFill} />
        {treatments.tints.map((tint, i) => (
          <View key={i} style={[StyleSheet.absoluteFill, { backgroundColor: tint, borderRadius }]} pointerEvents="none" />
        ))}
        <View style={[contentStyle]}>{children}</View>
      </View>
    );
  }

  if (treatments.kind === 'slate' || treatments.kind === 'walnut') {
    return (
      <LinearGradient
        colors={treatments.gradient}
        start={{ x: 0.5, y: 0 }}
        end={{ x: 0.5, y: 1 }}
        style={[
          styles.outer,
          {
            borderRadius,
            borderWidth: borderless ? 0 : StyleSheet.hairlineWidth,
            borderColor: treatments.border,
            overflow: 'hidden',
          },
          treatments.shadow,
          style,
        ]}
      >
        {treatments.kind === 'walnut' && (
          <LinearGradient
            colors={WALNUT.colors as [string, string, ...string[]]}
            locations={WALNUT.locations as [number, number, ...number[]]}
            start={{ x: 0, y: 0 }}
            end={{ x: 0.08, y: 1 }}
            style={StyleSheet.absoluteFill}
            pointerEvents="none"
          />
        )}
        <View style={[styles.topLight, { backgroundColor: treatments.topLight }]} pointerEvents="none" />
        <View style={[contentStyle]}>{children}</View>
      </LinearGradient>
    );
  }

  if (treatments.kind === 'clay') {
    return (
      <View
        style={[
          styles.outer,
          {
            borderRadius,
            borderWidth: borderless ? 0 : StyleSheet.hairlineWidth,
            borderColor: treatments.border,
            backgroundColor: treatments.bg,
            overflow: 'hidden',
          },
          treatments.shadow,
          style,
        ]}
      >
        <View style={[styles.topLightStrong]} pointerEvents="none" />
        <View style={[styles.bottomShade]} pointerEvents="none" />
        <View style={[contentStyle]}>{children}</View>
      </View>
    );
  }

  // solid (soft / paper)
  return (
    <View
      style={[
        styles.outer,
        {
          borderRadius,
          borderWidth: borderless ? 0 : StyleSheet.hairlineWidth,
          borderColor: borderless ? 'transparent' : treatments.border,
          backgroundColor: treatments.bg,
        },
        treatments.shadow,
        style,
      ]}
    >
      <View style={[contentStyle]}>{children}</View>
    </View>
  );
}

const blurProps =
  Platform.OS === 'android'
    ? ({ experimentalBlurMethod: 'dimezisBlurView', blurReductionFactor: 4 } as const)
    : ({} as const);

const styles = StyleSheet.create({
  outer: {
    position: 'relative',
  },
  fill: {
    overflow: 'hidden',
  },
  topLight: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 1,
    opacity: 0.9,
  },
  topLightStrong: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 1.5,
    backgroundColor: 'rgba(255,255,255,0.08)',
  },
  bottomShade: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 10,
    backgroundColor: 'rgba(0,0,0,0.14)',
  },
});
