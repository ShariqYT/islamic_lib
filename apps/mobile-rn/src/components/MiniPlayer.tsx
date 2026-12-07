/**
 * Mini player — desktop .bottom-player idiom: flush bar above the tab bar,
 * hairline progress across the top edge (tap to seek), artwork, meta,
 * compact transport. Tap the body to expand the now-playing stage.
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
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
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

  // Swipe up on the bar expands the now-playing stage (parity with the
  // desktop deck's open gesture); tap still opens it too.
  const swipeUp = useMemo(
    () =>
      Gesture.Pan()
        .activeOffsetY([-12, 12])
        .onEnd((e) => {
          if (e.translationY < -30 || e.velocityY < -500) player.setExpanded(true);
        }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  if (!track) return null;

  const duration = player.durationSec > 0 ? player.durationSec : track.durationMs / 1000;
  const fraction = duration > 0 ? Math.min(1, Math.max(0, player.positionSec / duration)) : 0;

  return (
    <GestureDetector gesture={swipeUp}>
    <Pressable
      style={styles.bar}
      onPress={() => player.setExpanded(true)}
      accessibilityLabel="Open now playing"
    >
      {/* hairline progress along the top edge (tap to seek) */}
      <Pressable
        style={styles.seekTouch}
        onLayout={(e) => setTrackWidth(Math.max(1, e.nativeEvent.layout.width))}
        onPress={(e) => {
          const { locationX } = e.nativeEvent;
          if (duration > 0) player.seekTo((locationX / trackWidth) * duration);
        }}
        accessibilityLabel="Seek"
      >
        <View style={styles.seekTrack}>
          <View
            style={[
              styles.seekFill,
              {
                width: `${fraction * 100}%`,
                shadowColor: t.accent,
                shadowOpacity: 0.8,
                shadowRadius: 4,
              },
            ]}
          />
        </View>
      </Pressable>

      <View style={styles.row}>
        <Artwork seed={track.seed} label={track.title} size={44} radius={10} />
        <View style={styles.meta}>
          <Text style={styles.title} numberOfLines={1}>
            {track.title}
          </Text>
          <Text style={styles.artist} numberOfLines={1}>
            {track.artist}
          </Text>
        </View>
        <Pressable onPress={player.previous} hitSlop={10} style={styles.control} accessibilityLabel="Previous">
          <Ionicons name="play-skip-back" size={19} color={t.text2} />
        </Pressable>
        <Pressable
          onPress={player.toggle}
          hitSlop={10}
          style={styles.playButton}
          accessibilityLabel={player.isPlaying ? 'Pause' : 'Play'}
        >
          <LinearGradient
            colors={[mix(t.accent, '#ffffff', 0.12), mix(t.accent, '#000000', 0.34)]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.playGradient}
          >
            <Ionicons
              name={player.isPlaying ? 'pause' : 'play'}
              size={18}
              color="#101014"
              style={{ marginLeft: player.isPlaying ? 0 : 2 }}
            />
          </LinearGradient>
        </Pressable>
        <Pressable onPress={player.next} hitSlop={10} style={styles.control} accessibilityLabel="Next">
          <Ionicons name="play-skip-forward" size={19} color={t.text2} />
        </Pressable>
      </View>
    </Pressable>
    </GestureDetector>
  );
}

const createStyles = (t: ReturnType<typeof useTheme>) =>
  StyleSheet.create({
    bar: {
      backgroundColor: t.bgElev,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: t.line,
    },
    seekTouch: {
      height: 9,
      justifyContent: 'center',
    },
    seekTrack: {
      height: 2.5,
      backgroundColor: withAlpha(t.text, 0.1),
      width: '100%',
    },
    seekFill: {
      height: 2.5,
      backgroundColor: t.accent,
    },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 10,
      paddingBottom: 8,
      paddingTop: 1,
      gap: 9,
    },
    meta: {
      flex: 1,
      minWidth: 0,
    },
    title: {
      color: t.text,
      fontSize: 13,
      fontFamily: t.fonts.uiSemiBold,
      letterSpacing: -0.1,
    },
    artist: {
      color: t.text2,
      fontSize: 10.5,
      fontFamily: t.fonts.ui,
      marginTop: 2,
    },
    control: {
      width: 38,
      height: 38,
      alignItems: 'center',
      justifyContent: 'center',
    },
    playButton: {
      width: 40,
      height: 40,
      borderRadius: 20,
    },
    playGradient: {
      width: 40,
      height: 40,
      borderRadius: 20,
      alignItems: 'center',
      justifyContent: 'center',
      shadowColor: t.accent,
      shadowOpacity: 0.4,
      shadowRadius: 8,
      elevation: 4,
    },
  });
