/**
 * Desktop-parity 5-band Equalizer console for Android/React Native.
 *
 * Mirrors apps/desktop/src/components/EqPanel.tsx:
 * - Master power switch (bypass preserves your custom curve)
 * - 8 presets (Flat, Nasheed, Duff, Vocal, Warm, Bass, Presence, Soft)
 * - 5 vertical faders (60 Hz, 250 Hz, 1 kHz, 4 kHz, 12 kHz) with ±12 dB range
 * - One-tap reset to flat
 */
import React, { useMemo, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { LinearGradient } from 'expo-linear-gradient';
import { useTheme } from '../theme/ThemeContext';
import { mix, withAlpha } from '../theme/tokens';
import {
  clampGain,
  EQ_BAND_LABELS,
  EQ_BANDS,
  EQ_GAIN_MAX,
  EQ_GAIN_MIN,
  EQ_PRESETS,
  type EqSnapshot,
} from '../eq';

export function EqPanel({
  snapshot,
  onSetBand,
  onApplyPreset,
  onSetEnabled,
  onReset,
}: {
  snapshot: EqSnapshot;
  onSetBand: (index: number, gain: number) => void;
  onApplyPreset: (name: string) => void;
  onSetEnabled: (enabled: boolean) => void;
  onReset: () => void;
}) {
  const t = useTheme();
  const styles = useMemo(() => createStyles(t), [t]);
  const [faderHeight, setFaderHeight] = useState(118);
  const { enabled, preset: activePreset, bands } = snapshot;
  const activeDetail =
    EQ_PRESETS.find((p) => p.name === activePreset)?.detail ?? 'Custom 5-band curve';

  return (
    <View style={[styles.console, !enabled && styles.consoleBypassed]}>
      <View style={styles.head}>
        <View style={{ flex: 1 }}>
          <Text style={styles.overline}>FIVE-BAND EQUALIZER</Text>
          <Text style={styles.sub}>{activeDetail}</Text>
        </View>
        <View style={styles.powerRow}>
          <Ionicons
            name="power"
            size={14}
            color={enabled ? t.accent : t.text3}
          />
          <Switch
            value={enabled}
            onValueChange={onSetEnabled}
            trackColor={{ false: t.surface3, true: t.accentSoft20 }}
            thumbColor={enabled ? t.accent : t.text3}
            ios_backgroundColor={t.surface3}
            accessibilityLabel="Equalizer enabled"
          />
        </View>
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.presetStrip}
      >
        {EQ_PRESETS.map((preset) => {
          const selected = activePreset === preset.name;
          return (
            <Pressable
              key={preset.name}
              onPress={() => onApplyPreset(preset.name)}
              style={[
                styles.presetChip,
                selected && {
                  backgroundColor: t.accent,
                  borderColor: t.accent,
                },
              ]}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              accessibilityLabel={`${preset.name} preset: ${preset.detail}`}
            >
              <Text
                style={[
                  styles.presetChipText,
                  selected && { color: '#101014', fontFamily: t.fonts.uiBold },
                ]}
              >
                {preset.name}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      <View style={styles.rail}>
        {EQ_BANDS.map((bandName, idx) => {
          const val = bands[idx] ?? 0;
          const pct = ((val - EQ_GAIN_MIN) / (EQ_GAIN_MAX - EQ_GAIN_MIN)) * 100;
          return (
            <View key={bandName} style={styles.faderCol}>
              <Text
                style={[
                  styles.gainLabel,
                  val > 0 && { color: t.accent },
                  val < 0 && { color: '#8db4ff' },
                ]}
              >
                {val > 0 ? `+${val}` : `${val}`} dB
              </Text>

              <Pressable
                onPress={() => onSetBand(idx, clampGain(val + 1))}
                hitSlop={6}
                style={styles.stepBtn}
                accessibilityLabel={`Boost ${bandName}`}
              >
                <Ionicons name="add" size={13} color={t.text2} />
              </Pressable>

              <Pressable
                onLayout={(e) => {
                  const h = e.nativeEvent.layout.height;
                  if (h > 40) setFaderHeight(h);
                }}
                onStartShouldSetResponder={() => true}
                onMoveShouldSetResponder={() => true}
                onResponderGrant={(e) => {
                  const y = e.nativeEvent.locationY;
                  const ratio = 1 - Math.min(1, Math.max(0, y / Math.max(1, faderHeight)));
                  const nextGain = clampGain(
                    EQ_GAIN_MIN + ratio * (EQ_GAIN_MAX - EQ_GAIN_MIN),
                  );
                  onSetBand(idx, nextGain);
                }}
                onResponderMove={(e) => {
                  const y = e.nativeEvent.locationY;
                  const ratio = 1 - Math.min(1, Math.max(0, y / Math.max(1, faderHeight)));
                  const nextGain = clampGain(EQ_GAIN_MIN + ratio * (EQ_GAIN_MAX - EQ_GAIN_MIN));
                  onSetBand(idx, nextGain);
                }}
                style={styles.faderTrack}
                accessibilityRole="adjustable"
                accessibilityLabel={`${bandName} fader, ${val} decibels`}
              >
                <View style={styles.zeroTick} pointerEvents="none" />
                <LinearGradient
                  colors={[mix(t.accent, '#ffffff', 0.16), t.accent]}
                  style={[styles.faderFill, { height: `${pct}%` }]}
                />
                <View
                  style={[
                    styles.faderThumb,
                    { bottom: `${pct}%`, marginBottom: -7 },
                  ]}
                  pointerEvents="none"
                />
              </Pressable>

              <Pressable
                onPress={() => onSetBand(idx, clampGain(val - 1))}
                hitSlop={6}
                style={styles.stepBtn}
                accessibilityLabel={`Cut ${bandName}`}
              >
                <Ionicons name="remove" size={13} color={t.text2} />
              </Pressable>

              <Text style={styles.bandLabel}>{EQ_BAND_LABELS[idx]}</Text>
            </View>
          );
        })}
      </View>

      <Pressable
        onPress={onReset}
        style={styles.resetBtn}
        accessibilityRole="button"
        accessibilityLabel="Reset equalizer to flat"
      >
        <Ionicons name="refresh" size={13} color={t.text2} />
        <Text style={styles.resetText}>RESET TO FLAT</Text>
      </Pressable>
    </View>
  );
}

const createStyles = (t: ReturnType<typeof useTheme>) =>
  StyleSheet.create({
    console: {
      borderRadius: 18,
      borderWidth: 1,
      borderColor: t.line,
      backgroundColor: withAlpha(t.text, 0.03),
      padding: 14,
    },
    consoleBypassed: {
      opacity: 0.78,
    },
    head: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 10,
      marginBottom: 10,
    },
    overline: {
      color: t.text3,
      fontSize: 9,
      fontFamily: t.fonts.uiBold,
      letterSpacing: 1.8,
    },
    sub: {
      color: t.text3,
      fontSize: 11,
      fontFamily: t.fonts.ui,
      marginTop: 2,
    },
    powerRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
    },
    presetStrip: {
      flexDirection: 'row',
      gap: 7,
      paddingVertical: 4,
      marginBottom: 8,
    },
    presetChip: {
      height: 30,
      paddingHorizontal: 13,
      borderRadius: 99,
      borderWidth: 1,
      borderColor: t.line,
      backgroundColor: withAlpha(t.text, 0.04),
      alignItems: 'center',
      justifyContent: 'center',
    },
    presetChipText: {
      color: t.text2,
      fontSize: 11.5,
      fontFamily: t.fonts.uiMedium,
    },
    rail: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      paddingVertical: 6,
      gap: 6,
    },
    faderCol: {
      flex: 1,
      alignItems: 'center',
      gap: 5,
    },
    gainLabel: {
      color: t.text3,
      fontSize: 10,
      fontFamily: t.fonts.uiBold,
      minHeight: 14,
    },
    stepBtn: {
      width: 28,
      height: 22,
      borderRadius: 7,
      borderWidth: 1,
      borderColor: t.line,
      backgroundColor: withAlpha(t.text, 0.04),
      alignItems: 'center',
      justifyContent: 'center',
    },
    faderTrack: {
      width: 32,
      height: 118,
      borderRadius: 99,
      backgroundColor: withAlpha(t.text, 0.09),
      overflow: 'hidden',
      justifyContent: 'flex-end',
      alignItems: 'center',
    },
    zeroTick: {
      position: 'absolute',
      left: 4,
      right: 4,
      top: '50%',
      height: 1,
      backgroundColor: withAlpha(t.text, 0.18),
    },
    faderFill: {
      width: '100%',
      borderRadius: 99,
    },
    faderThumb: {
      position: 'absolute',
      width: 24,
      height: 14,
      borderRadius: 5,
      backgroundColor: '#f5f6fa',
      borderWidth: 1,
      borderColor: 'rgba(0,0,0,0.35)',
    },
    bandLabel: {
      color: t.text3,
      fontSize: 9.5,
      fontFamily: t.fonts.uiBold,
      letterSpacing: 0.8,
      marginTop: 2,
    },
    resetBtn: {
      marginTop: 10,
      alignSelf: 'flex-start',
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      paddingHorizontal: 10,
      paddingVertical: 6,
      borderRadius: 8,
      borderWidth: 1,
      borderColor: t.line,
      backgroundColor: withAlpha(t.text, 0.03),
    },
    resetText: {
      color: t.text2,
      fontSize: 10,
      fontFamily: t.fonts.uiBold,
      letterSpacing: 1,
    },
  });
