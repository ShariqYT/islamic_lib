/**
 * MiniPlayer — Apple-rounded floating dock card above the bottom tab bar with:
 * - Rounded square artwork thumbnail (radius 12)
 * - Track title & artist
 * - Previous, circular gradient Play/Pause, Next
 * - Visible interactive Seek Bar / Audio Progress Bar with elapsed & total time
 *   and draggable/tappable thumb.
 */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useReducedMotion } from '../accessibility/useReducedMotion';
import {
  Animated,
  Easing,
  Image,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { LinearGradient } from 'expo-linear-gradient';
import { useTheme, useThemeActions } from '../theme/ThemeContext';
import { mix, withAlpha } from '../theme/tokens';
import { usePlayer } from '../player/PlayerContext';
import { usePlaybackSeconds } from '../player/playbackClock';
import { formatTime } from '../api';
import { Artwork } from './Artwork';
import { getArtworkAccent, getPlayerArtwork } from '../artworkPalette';

export function MiniPlayer() {
  const t = useTheme();
  const styles = useMemo(() => createStyles(t), [t]);
  const player = usePlayer();
  const [trackWidth, setTrackWidth] = useState(260);
  const track = player.currentTrack;
  const localArtworkSource = track?.source.type === 'local' ? track.source.uri : null;
  const [artworkBackdropUri, setArtworkBackdropUri] = useState<string | null>(track?.artworkUrl ?? null);
  const [artworkPalette, setArtworkPalette] = useState<string | null>(null);
  const { powerMode } = useThemeActions();
  const reduceMotion = useReducedMotion();
  const reveal = useRef(new Animated.Value(1)).current;
  const hasTrack = !!track;
  useEffect(() => {
    let cancelled = false;
    setArtworkBackdropUri(track?.artworkUrl ?? null);
    setArtworkPalette(null);
    if (!track) return () => { cancelled = true; };
    void getPlayerArtwork(track).then(async (uri) => {
      if (cancelled) return;
      setArtworkBackdropUri(uri);
      if (uri) {
        const color = await getArtworkAccent(uri);
        if (!cancelled) setArtworkPalette(color);
      }
    }).catch(() => {});
    return () => { cancelled = true; };
  }, [track?.id, track?.artworkUrl, localArtworkSource]);
  useEffect(() => {
    reveal.stopAnimation();
    if (!hasTrack || reduceMotion || powerMode === 'power-saver') { reveal.setValue(1); return; }
    reveal.setValue(0);
    const animation = Animated.timing(reveal, {
      toValue: 1, duration: 300, easing: Easing.out(Easing.cubic), useNativeDriver: true,
    });
    animation.start();
    return () => animation.stop();
  }, [hasTrack, powerMode, reduceMotion, reveal]);
  // Only this component tracks the playhead; the rest of the tree does not
  // re-render as the clock advances. The bar follows the smooth clock, while
  // the elapsed label is quantised to whole seconds (its own 1 Hz tick) so the
  // text node is repainted once a second instead of ten times.
  const positionSec = usePlaybackSeconds();
  const [elapsedLabel, setElapsedLabel] = useState(0);
  const secondBucket = Math.floor(positionSec);
  useEffect(() => {
    setElapsedLabel(secondBucket);
  }, [secondBucket]);

  if (!track) return null;

  const duration = player.durationSec > 0 ? player.durationSec : track.durationMs / 1000;

  const fraction = duration > 0 ? Math.min(1, Math.max(0, positionSec / duration)) : 0;

  return (
    <Animated.View
      style={[
        styles.card,
        { opacity: reveal, transform: [{ translateY: reveal.interpolate({ inputRange: [0, 1], outputRange: [6, 0] }) }] },
        {
          backgroundColor: mix(artworkPalette ?? t.accent, t.surface2, 0.13),
          borderColor: withAlpha(artworkPalette ?? t.accent, 0.38),
        },
      ]}
    >
      {artworkBackdropUri ? <Image key={artworkBackdropUri} source={{ uri: artworkBackdropUri }} blurRadius={45} style={[StyleSheet.absoluteFill, { opacity: 0.19 }]} pointerEvents="none" /> : null}
      <LinearGradient
        colors={[withAlpha(artworkPalette ?? t.accent, 0.2), withAlpha(t.surface2, 0.78), t.surface2]}
        locations={[0, 0.62, 1]}
        style={StyleSheet.absoluteFill}
        pointerEvents="none"
      />
      <Pressable
        style={styles.row}
        onPress={() => player.setExpanded(true)}
        accessibilityLabel="Open now playing"
      >
        <Artwork seed={track.seed} label={track.title} uri={track.artworkUrl} audioUri={track.source.type === 'local' ? track.source.uri : null} size={42} radius={12} />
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
      </Pressable>

      {/* Interactive Seek Bar & Audio Progress Row */}
      <View style={styles.seekRow}>
        <Text style={styles.timeLabel}>{formatTime(elapsedLabel)}</Text>
        <View
          style={styles.seekTouch}
          onLayout={(e) => setTrackWidth(Math.max(1, e.nativeEvent.layout.width))}
          onStartShouldSetResponder={() => true}
          onMoveShouldSetResponder={() => true}
          onResponderTerminationRequest={() => false}
          onResponderGrant={(e) => {
            // Tap anywhere seeks; dragging the thumb scrubs continuously.
            const { locationX } = e.nativeEvent;
            if (duration > 0) {
              player.seekTo(Math.min(1, Math.max(0, locationX / trackWidth)) * duration);
            }
          }}
          onResponderMove={(e) => {
            const { locationX } = e.nativeEvent;
            if (duration > 0) {
              player.seekTo(Math.min(1, Math.max(0, locationX / trackWidth)) * duration);
            }
          }}
          accessibilityLabel="Seek audio progress"
          accessibilityRole="adjustable"
        >
          <View style={[styles.seekTrack, { backgroundColor: withAlpha(t.text, 0.14) }]}>
            <LinearGradient
              colors={[t.accent, mix(t.accent, '#6366f1', 0.3)]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={[
                styles.seekFill,
                { width: `${fraction * 100}%` },
              ]}
            />
          </View>
          <View
            pointerEvents="none"
            style={[
              styles.seekThumb,
              {
                left: `${fraction * 100}%`,
                backgroundColor: '#ffffff',
                borderColor: t.accent,
              },
            ]}
          />
        </View>
        <Text style={styles.timeLabel}>{formatTime(duration)}</Text>
      </View>
    </Animated.View>
  );
}

const createStyles = (t: ReturnType<typeof useTheme>) =>
  StyleSheet.create({
    card: {
      marginHorizontal: 10,
      marginTop: 6,
      marginBottom: 4,
      borderRadius: 20,
      borderWidth: 1,
      overflow: 'hidden',
      paddingBottom: 7,
    },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 12,
      paddingTop: 9,
      paddingBottom: 4,
      gap: 4,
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
      width: 44,
      height: 44,
      borderRadius: 22,
      overflow: 'hidden',
      alignItems: 'center',
      justifyContent: 'center',
    },
    playButton: {
      width: 44,
      height: 44,
      borderRadius: 22,
      overflow: 'hidden',
      alignItems: 'center',
      justifyContent: 'center',
    },
    seekRow: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 12,
      gap: 8,
      marginTop: 2,
    },
    timeLabel: {
      color: t.text3,
      fontSize: 10,
      fontFamily: t.fonts.uiMedium,
      fontVariant: ['tabular-nums'],
      minWidth: 28,
      textAlign: 'center',
    },
    seekTouch: {
      flex: 1,
      height: 40,
      justifyContent: 'center',
      position: 'relative',
    },
    seekTrack: {
      height: 5,
      width: '100%',
      borderRadius: 999,
      overflow: 'hidden',
    },
    seekFill: {
      height: 5,
      borderRadius: 999,
    },
    seekThumb: {
      position: 'absolute',
      width: 11,
      height: 11,
      borderRadius: 6,
      borderWidth: 2,
      marginLeft: -5.5,
      top: 14.5,
    },
  });
