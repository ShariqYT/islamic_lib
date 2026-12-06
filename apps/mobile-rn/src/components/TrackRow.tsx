/**
 * Flat, Spotify-style library row: artwork tile, title/artist, duration,
 * favorite star. Current row gets a soft accent tint + accent title.
 */
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { palette, serif } from '../theme';
import { formatTime } from '../api';
import { Artwork } from './Artwork';
import type { PlayerTrack } from '../player/PlayerContext';

export function TrackRow({
  track,
  subtitle,
  isCurrent,
  isFavorite,
  onPress,
  onToggleFavorite,
}: {
  track: PlayerTrack;
  subtitle: string;
  isCurrent: boolean;
  isFavorite: boolean;
  onPress: () => void;
  onToggleFavorite: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.row,
        isCurrent && styles.currentRow,
        pressed && styles.pressed,
      ]}
    >
      <Artwork seed={track.seed} label={track.title} size={56} radius={12} />
      <View style={styles.meta}>
        <Text
          style={[styles.title, isCurrent && styles.currentTitle]}
          numberOfLines={1}
        >
          {track.title}
        </Text>
        <Text style={styles.subtitle} numberOfLines={1}>
          {subtitle}
        </Text>
      </View>
      <Text style={styles.duration}>{formatTime(track.durationMs / 1000)}</Text>
      <Pressable
        onPress={onToggleFavorite}
        hitSlop={14}
        style={styles.star}
        accessibilityLabel={isFavorite ? 'Remove from favorites' : 'Add to favorites'}
      >
        <Ionicons
          name={isFavorite ? 'star' : 'star-outline'}
          size={20}
          color={isFavorite ? palette.gold : palette.tertiary}
        />
      </Pressable>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 7,
    borderRadius: 14,
  },
  currentRow: {
    backgroundColor: 'rgba(63, 214, 164, 0.10)',
    borderColor: 'rgba(63, 214, 164, 0.28)',
    borderWidth: 1,
  },
  pressed: {
    backgroundColor: 'rgba(255,255,255,0.04)',
  },
  meta: {
    flex: 1,
    minWidth: 0,
    marginLeft: 12,
  },
  title: {
    color: palette.text,
    fontSize: 15,
    fontWeight: '700',
  },
  currentTitle: {
    color: palette.accent,
  },
  subtitle: {
    color: palette.muted,
    fontSize: 12,
    marginTop: 3,
  },
  duration: {
    color: palette.tertiary,
    fontSize: 11,
    marginRight: 2,
    marginLeft: 8,
  },
  star: {
    width: 40,
    alignItems: 'center',
  },
});
