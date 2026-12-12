/**
 * Deterministic generated artwork — desktop-parity tile: gradient pair from
 * seed hash, serif-initial letter, sheen, hairline ring.
 */
import React, { useEffect, useState } from 'react';
import { getLocalArtwork } from '../localArtwork';
import { Image } from 'expo-image';
import { StyleSheet, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { LinearGradient } from 'expo-linear-gradient';
import { gradientFor } from '../theme';
import { useTheme } from '../theme/ThemeContext';

export function Artwork({
  seed,
  label,
  size,
  radius,
  uri,
  audioUri,
}: {
  seed: string;
  label?: string;
  size: number;
  radius?: number;
  uri?: string | null;
  audioUri?: string | null;
}) {
  const t = useTheme();
  const [failed, setFailed] = useState<string | null>(null);
  const [local, setLocal] = useState<{ source: string; uri: string | null } | null>(null);
  useEffect(() => {
    if (uri || !audioUri) return;
    let live = true;
    void getLocalArtwork(audioUri).then((result) => { if (live) setLocal({ source: audioUri, uri: result }); });
    return () => { live = false; };
  }, [uri, audioUri]);
  const artwork = uri || (local && local.source === audioUri ? local.uri : null);
  const effectiveRadius = radius ?? Math.max(12, Math.round(size * 0.28));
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
      {artwork && artwork !== failed ? <Image alt="" source={{ uri: artwork }} style={StyleSheet.absoluteFill} contentFit="cover" onError={() => setFailed(artwork)} /> : null}
      {/* sheen */}
      <View style={styles.sheen} pointerEvents="none" />
      {(!artwork || artwork === failed) && <Ionicons name="musical-notes-outline" size={size * 0.38} color="#ffffff" accessibilityLabel={label ? `No artwork for ${label}` : 'No artwork'} />}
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
});
