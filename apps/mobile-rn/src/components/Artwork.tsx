/**
 * Deterministic generated artwork — desktop-parity tile: gradient pair from
 * seed hash, serif-initial letter, sheen, hairline ring.
 */
import React, { useState } from 'react';
import { Image } from 'expo-image';
import { StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { gradientFor } from '../theme';
import { useTheme } from '../theme/ThemeContext';

export function Artwork({
  seed,
  label,
  size,
  radius,
  uri,
}: {
  seed: string;
  label?: string;
  size: number;
  radius?: number;
  uri?: string | null;
}) {
  const t = useTheme();
  const [failed, setFailed] = useState<string | null>(null);
  const effectiveRadius = radius ?? Math.max(12, Math.round(size * 0.28));
  const letter =
    (label ?? seed).trim().replace(/^\W*/u, '').trim()[0]?.toUpperCase() ?? '♪';
  const [from, to] = gradientFor(seed);
  return (
    <LinearGradient
      colors={[from, to]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={[
        styles.tile,
        {
          width: size,
          height: size,
          borderRadius: Math.max(12, effectiveRadius),
          borderWidth: StyleSheet.hairlineWidth,
          borderColor: t.lineStrong,
        },
      ]}
    >
      {uri && uri !== failed ? <Image source={{ uri }} style={StyleSheet.absoluteFill} contentFit="cover" onError={() => setFailed(uri)} /> : null}
      {/* sheen */}
      <View style={styles.sheen} pointerEvents="none" />
      {(!uri || uri === failed) && <Text
        style={[
          styles.letter,
          { fontSize: size * 0.42, fontFamily: t.fonts.uiBold },
        ]}
      >
        {letter}
      </Text>}
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  tile: {
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  sheen: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: '45%',
    backgroundColor: 'rgba(255,255,255,0.07)',
  },
  letter: {
    color: '#F3EADA',
    fontWeight: '700',
  },
});
