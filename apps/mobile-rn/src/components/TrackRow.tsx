import React, { memo, useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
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
  selectable = false,
  selected = false,
  onPressIndex,
  onToggleFavoriteId,
  onToggleSelect,
  onLongPressTrack,
}: {
  track: PlayerTrack;
  index: number;
  subtitle: string;
  isCurrent: boolean;
  isFavorite: boolean;
  selectable?: boolean;
  selected?: boolean;
  onPressIndex: (index: number) => void;
  onToggleFavoriteId: (id: string) => void;
  onToggleSelect?: (id: string) => void;
  onLongPressTrack?: (track: PlayerTrack, index: number) => void;
}) {
  const t = useTheme();
  const styles = useMemo(() => createStyles(t), [t]);

  return (
    <Pressable
      onPress={() => {
        if (selectable && onToggleSelect) {
          onToggleSelect(track.id);
        } else {
          onPressIndex(index);
        }
      }}
      onLongPress={() => onLongPressTrack?.(track, index)}
      delayLongPress={220}
      style={({ pressed }) => [
        styles.row,
        isCurrent && styles.currentRow,
        selected && {
          backgroundColor: withAlpha(t.accent, 0.16),
          borderColor: withAlpha(t.accent, 0.5),
        },
        pressed && !isCurrent && styles.pressed,
      ]}
      accessibilityRole="button"
      accessibilityLabel={`${track.title}, ${subtitle}`}
      accessibilityState={{ selected: selectable ? selected : isCurrent }}
    >
      {selectable && (
        <Pressable
          onPress={() => onToggleSelect?.(track.id)}
          hitSlop={8}
          style={[
            styles.checkbox,
            {
              borderColor: selected ? t.accent : t.text3,
              backgroundColor: selected ? t.accent : 'transparent',
            },
          ]}
        >
          {selected && <Ionicons name="checkmark" size={13} color="#ffffff" />}
        </Pressable>
      )}
      <Artwork seed={track.seed} label={track.title} uri={track.artworkUrl} audioUri={track.source.type === 'local' ? track.source.uri : null} size={46} radius={11} />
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
        onPress={(event) => { event.stopPropagation(); onToggleFavoriteId(track.id); }}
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
      paddingVertical: 10,
      borderRadius: 16,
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
    checkbox: {
      width: 20,
      height: 20,
      borderRadius: 6,
      borderWidth: 1.5,
      alignItems: 'center',
      justifyContent: 'center',
      marginRight: 10,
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
      fontSize: 11,
      fontFamily: t.fonts.uiMedium,
      fontVariant: ['tabular-nums'],
      letterSpacing: 0.3,
      marginLeft: 8,
      marginRight: 2,
    },
    star: {
      width: 44,
      height: 44,
      alignItems: 'center',
      justifyContent: 'center',
    },
  });
