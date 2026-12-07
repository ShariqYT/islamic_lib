/**
 * Library/catalog row — desktop online-track-row idiom: artwork tile,
 * title/sub, trailing duration + favorite. Current row gets the accent
 * soft fill + hairline accent border.
 */
import React, { memo, useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../theme/ThemeContext';
import { withAlpha } from '../theme/tokens';
import { formatTime } from '../api';
import { Artwork } from './Artwork';
import type { PlayerTrack } from '../player/PlayerContext';

export const TrackRow = memo(function TrackRow({
  track,
  index,
  subtitle,
  isCurrent,
  isFavorite,
  onPressIndex,
  onToggleFavoriteId,
}: {
  track: PlayerTrack;
  index: number;
  subtitle: string;
  isCurrent: boolean;
  isFavorite: boolean;
  onPressIndex: (index: number) => void;
  onToggleFavoriteId: (id: string) => void;
}) {
  const t = useTheme();
  const styles = useMemo(() => createStyles(t), [t]);

  return (
    <Pressable
      onPress={() => onPressIndex(index)}
      style={({ pressed }) => [
        styles.row,
        isCurrent && styles.currentRow,
        pressed && !isCurrent && styles.pressed,
      ]}
      accessibilityRole="button"
    >
      <Artwork seed={track.seed} label={track.title} size={50} radius={10} />
      <View style={styles.meta}>
        <Text
          style={[styles.title, isCurrent && { color: t.accent }]}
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
        onPress={() => onToggleFavoriteId(track.id)}
        hitSlop={12}
        style={styles.star}
        accessibilityLabel={isFavorite ? 'Remove from favorites' : 'Add to favorites'}
      >
        <Ionicons
          name={isFavorite ? 'star' : 'star-outline'}
          size={18}
          color={isFavorite ? t.accent : t.text3}
        />
      </Pressable>
    </Pressable>
  );
});

const createStyles = (t: ReturnType<typeof useTheme>) =>
  StyleSheet.create({
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 10,
      paddingVertical: 6,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: 'transparent',
    },
    currentRow: {
      backgroundColor: t.accentSoft12,
      borderColor: withAlpha(t.accent, 0.32),
    },
    pressed: {
      backgroundColor: withAlpha(t.text, 0.05),
    },
    meta: {
      flex: 1,
      minWidth: 0,
      marginLeft: 12,
    },
    title: {
      color: t.text,
      fontSize: 13.5,
      fontFamily: t.fonts.uiSemiBold,
      letterSpacing: -0.1,
    },
    subtitle: {
      color: t.text2,
      fontSize: 11,
      fontFamily: t.fonts.ui,
      marginTop: 2,
    },
    duration: {
      color: t.text3,
      fontSize: 10.5,
      fontFamily: t.fonts.uiMedium,
      fontVariant: ['tabular-nums'],
      letterSpacing: 0.3,
      marginLeft: 8,
      marginRight: 2,
    },
    star: {
      width: 36,
      height: 36,
      alignItems: 'center',
      justifyContent: 'center',
    },
  });
