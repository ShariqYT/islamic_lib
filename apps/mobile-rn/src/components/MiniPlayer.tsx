/**
 * MiniPlayer — matches Screens 3, 4, 7, 8, 10 of the IslamicLib Player UI Showcase:
 * Rounded floating card above the bottom tab bar with artwork thumbnail,
 * track title & artist, Previous, circular gradient Play/Pause, Next, and progress bar.
 */
import React, { useMemo, useState } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useTheme } from '../theme/ThemeContext';
import { mix, withAlpha } from '../theme/tokens';
import { usePlayer } from '../player/PlayerContext';
import { Artwork } from './Artwork';

export function MiniPlayer() {
  const t = useTheme();
  const styles = useMemo(() => createStyles(t), [t]);
  const player = usePlayer();
  const [trackWidth, setTrackWidth] = useState(360);
  const track = player.currentTrack;

  if (!track) return null;

  const duration = player.durationSec > 0 ? player.durationSec : track.durationMs / 1000;
  const fraction = duration > 0 ? Math.min(1, Math.max(0, player.positionSec / duration)) : 0;

  return (
    <Pressable
      style={[
        styles.card,
        {
          backgroundColor: t.surface2,
          borderColor: withAlpha(t.accent, 0.32),
        },
      ]}
      onPress={() => player.setExpanded(true)}
      accessibilityLabel="Open now playing"
    >
      <View style={styles.row}>
        <Artwork seed={track.seed} label={track.title} size={42} radius={10} />
        <View style={styles.meta}>
          <Text style={styles.title} numberOfLines={1}>
            {track.title}
          </Text>
          <Text style={styles.artist} numberOfLines={1}>
            {track.artist}
          </Text>
        </View>

        <Pressable
          onPress={(e) => {
            e.stopPropagation?.();
            player.previous();
          }}
          hitSlop={8}
          style={styles.control}
          accessibilityLabel="Previous"
        >
          <Ionicons name="play-skip-back" size={16} color={t.text2} />
        </Pressable>

        <Pressable
          onPress={(e) => {
            e.stopPropagation?.();
            player.toggle();
          }}
          hitSlop={8}
          style={styles.playButton}
          accessibilityLabel={player.isPlaying ? 'Pause' : 'Play'}
        >
          <LinearGradient
            colors={[t.accent, mix(t.accent, '#4f46e5', 0.35)]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={StyleSheet.absoluteFill}
          />
          <Ionicons
            name={player.isPlaying ? 'pause' : 'play'}
            size={16}
            color="#ffffff"
            style={player.isPlaying ? undefined : { marginLeft: 1.5 }}
          />
        </Pressable>

        <Pressable
          onPress={(e) => {
            e.stopPropagation?.();
            player.next();
          }}
          hitSlop={8}
          style={styles.control}
          accessibilityLabel="Next"
        >
          <Ionicons name="play-skip-forward" size={16} color={t.text2} />
        </Pressable>
      </View>

      {/* Bottom progress line */}
      <Pressable
        style={styles.seekTouch}
        onLayout={(e) => setTrackWidth(Math.max(1, e.nativeEvent.layout.width))}
        onPress={(e) => {
          e.stopPropagation?.();
          const { locationX } = e.nativeEvent;
          if (duration > 0) player.seekTo((locationX / trackWidth) * duration);
        }}
        accessibilityLabel="Seek"
      >
        <View style={[styles.seekTrack, { backgroundColor: withAlpha(t.text, 0.1) }]}>
          <View
            style={[
              styles.seekFill,
              {
                width: `${fraction * 100}%`,
                backgroundColor: t.accent,
              },
            ]}
          />
        </View>
      </Pressable>
    </Pressable>
  );
}

const createStyles = (t: ReturnType<typeof useTheme>) =>
  StyleSheet.create({
    card: {
      marginHorizontal: 10,
      marginTop: 6,
      marginBottom: 4,
      borderRadius: 16,
      borderWidth: 1,
      overflow: 'hidden',
    },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 10,
      paddingVertical: 8,
      gap: 8,
    },
    meta: {
      flex: 1,
      minWidth: 0,
      marginLeft: 2,
    },
    title: {
      color: t.text,
      fontSize: 13,
      fontFamily: t.fonts.uiBold,
      letterSpacing: -0.1,
    },
    artist: {
      color: t.text2,
      fontSize: 11,
      fontFamily: t.fonts.ui,
      marginTop: 1,
    },
    control: {
      width: 30,
      height: 30,
      borderRadius: 15,
      alignItems: 'center',
      justifyContent: 'center',
    },
    playButton: {
      width: 34,
      height: 34,
      borderRadius: 17,
      overflow: 'hidden',
      alignItems: 'center',
      justifyContent: 'center',
    },
    seekTouch: {
      height: 4,
      justifyContent: 'flex-end',
    },
    seekTrack: {
      height: 2.5,
      width: '100%',
    },
    seekFill: {
      height: 2.5,
    },
  });
