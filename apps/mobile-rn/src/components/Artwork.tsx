/**
 * Deterministic generated artwork tile — same idea as the Kotlin app
 * (hash of the id/title → gradient pair + serif initial). No network art.
 */
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { gradientFor, serif } from '../theme';

export function Artwork({
  seed,
  label,
  size,
  radius = 12,
}: {
  seed: string;
  label?: string;
  size: number;
  radius?: number;
}) {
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
        { width: size, height: size, borderRadius: radius },
      ]}
    >
      {/* sheen */}
      <View style={styles.sheen} pointerEvents="none" />
      <Text style={[styles.letter, { fontSize: size * 0.42 }]}>{letter}</Text>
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
    borderBottomColor: 'rgba(255,255,255,0.05)',
  },
  letter: {
    color: '#F3EADA',
    fontFamily: serif,
    fontWeight: '700',
  },
});
