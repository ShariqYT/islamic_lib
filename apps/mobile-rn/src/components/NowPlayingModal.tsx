/**
 * Now Playing — desktop .deck / ExpandedStage idiom on a phone: ambient
 * accent glow, haloed 22px-radius artwork, deck eyebrow, glowing gradient
 * transport, 10px seek bar with bloom-on-drag thumb.
 */
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BackHandler,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import DraggableFlatList, { type RenderItemParams } from 'react-native-draggable-flatlist';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../theme/ThemeContext';
import { mix, withAlpha } from '../theme/tokens';
import { usePlayer, type PlayerTrack } from '../player/PlayerContext';
import { Artwork } from './Artwork';
import { RadialGlow } from './ui';
import { formatTime } from '../api';

export function NowPlayingModal() {
  const t = useTheme();
  const styles = useMemo(() => createStyles(t), [t]);
  const player = usePlayer();
  const [trackWidth, setTrackWidth] = useState(1);
  const [queueOpen, setQueueOpen] = useState(false);
  const insets = useSafeAreaInsets();
  const track = player.currentTrack;

  // Swipe gestures: down = dismiss, left = next, right = previous.
  const tx = useSharedValue(0);
  const ty = useSharedValue(0);
  const pan = useMemo(
    () =>
      Gesture.Pan()
        .activeOffsetX([-10, 10])
        .activeOffsetY([-10, 10])
        .onUpdate((e) => {
          tx.value = e.translationX;
          ty.value = Math.max(0, e.translationY);
        })
        .onEnd((e) => {
          const vertical = Math.abs(e.translationY) >= Math.abs(e.translationX);
          if (vertical && e.translationY > 110) {
            player.setExpanded(false);
          } else if (!vertical && e.translationX < -80) {
            player.next();
          } else if (!vertical && e.translationX > 80) {
            player.previous();
          }
          tx.value = withSpring(0, { damping: 22, stiffness: 260 });
          ty.value = withSpring(0, { damping: 22, stiffness: 260 });
        }),
    [player, tx, ty],
  );
  const panStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: tx.value }, { translateY: ty.value }],
  }));

  const renderQueueRow = useCallback(
    ({ item, drag, isActive, getIndex }: RenderItemParams<PlayerTrack>) => {
      const index = getIndex() ?? 0;
      const current = index === player.currentIndex;
      return (
        <Pressable
          onPress={() => player.playAt(index)}
          onLongPress={drag}
          delayLongPress={120}
          disabled={isActive}
          style={[
            styles.queueRow,
            current && { backgroundColor: t.accentSoft12, borderColor: withAlpha(t.accent, 0.34) },
            isActive && { opacity: 0.92, backgroundColor: t.surface2, borderColor: t.line },
          ]}
          accessibilityLabel={`Play ${item.title}`}
        >
          <Ionicons
            name="reorder-three"
            size={18}
            color={t.text3}
            style={styles.queueDragHint}
            onPressIn={drag}
          />
          <View style={styles.queueMeta}>
            <Text style={[styles.queueTitle, current && { color: t.accent }]} numberOfLines={1}>
              {item.title}
            </Text>
            <Text style={styles.queueArtist} numberOfLines={1}>
              {item.artist}
            </Text>
          </View>
          {current && <Ionicons name="volume-high" size={16} color={t.accent} />}
        </Pressable>
      );
    },
    [player, styles, t],
  );

  useEffect(() => {
    if (!player.expanded) {
      setQueueOpen(false);
      return;
    }
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (queueOpen) {
        setQueueOpen(false);
        return true;
      }
      player.setExpanded(false);
      return true;
    });
    return () => sub.remove();
  }, [player.expanded, player, queueOpen]);

  if (!player.expanded || !track) return null;

  const duration = player.durationSec > 0 ? player.durationSec : track.durationMs / 1000;
  const fraction = duration > 0 ? Math.min(1, Math.max(0, player.positionSec / duration)) : 0;

  return (
    <GestureDetector gesture={pan}>
      <Animated.View style={[styles.overlay, panStyle, { paddingTop: Math.max(insets.top + 6, 20) }]} accessibilityViewIsModal>
      {/* backdrop: vertical gradient + deck radial accent glow */}
      <LinearGradient
        colors={[t.bgElev, t.bg]}
        locations={[0, 0.35]}
        style={StyleSheet.absoluteFill}
      />
      <RadialGlow color={t.accentSoft12} size={440} style={styles.glowTop} />

      {/* top row */}
      <View style={styles.topRow}>
        <Pressable
          onPress={() => player.setExpanded(false)}
          hitSlop={12}
          style={styles.ghostButton}
          accessibilityLabel="Collapse player"
        >
          <Ionicons name="chevron-down" size={24} color={t.text2} />
        </Pressable>
        <Text style={styles.overline}>NOW PLAYING</Text>
        <Pressable
          onPress={() => setQueueOpen((v) => !v)}
          hitSlop={12}
          style={styles.ghostButton}
          accessibilityLabel={queueOpen ? 'Hide queue' : 'Show queue'}
          accessibilityRole="button"
        >
          <Ionicons name="list" size={22} color={queueOpen ? t.accent : t.text2} />
        </Pressable>
      </View>

      {/* artwork with accent halo */}
      <View style={styles.artWrap}>
        <RadialGlow color={t.accentGlow} size={330} style={styles.artGlow} />
        <View style={styles.artFrame}>
          <Artwork seed={track.seed} label={track.title} size={248} radius={22} />
        </View>
      </View>

      {/* meta */}
      <Text style={styles.eyebrow}>NASHEED</Text>
      <Text style={styles.title} numberOfLines={2}>
        {track.title}
      </Text>
      <Text style={styles.artist} numberOfLines={1}>
        {track.artist}
      </Text>

      {/* seek bar */}
      <Pressable
        onLayout={(e) => setTrackWidth(Math.max(1, e.nativeEvent.layout.width))}
        onPress={(e) => {
          const x = e.nativeEvent.locationX;
          if (duration > 0) player.seekTo((x / trackWidth) * duration);
        }}
        style={styles.seekTouch}
        accessibilityLabel="Seek"
        accessibilityRole="adjustable"
      >
        <View style={styles.seekTrack}>
          <LinearGradient
            colors={[t.accent, mix(t.accent, '#000000', 0.25)]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={[styles.seekFill, { width: `${fraction * 100}%` }]}
          />
        </View>
        <View
          style={[
            styles.thumb,
            { left: `${fraction * 100}%`, shadowColor: t.accent },
          ]}
        />
      </Pressable>
      <View style={styles.times}>
        <Text style={styles.timeText}>{formatTime(player.positionSec)}</Text>
        <Text style={styles.timeText}>{formatTime(duration)}</Text>
      </View>

      {/* transport */}
      <View style={styles.transport}>
        <Pressable
          onPress={player.toggleShuffle}
          hitSlop={12}
          style={[styles.modeButton, player.shuffle && styles.modeButtonActive]}
          accessibilityLabel="Shuffle"
        >
          <Ionicons name="shuffle" size={20} color={player.shuffle ? t.accent : t.text2} />
        </Pressable>
        <Pressable onPress={player.previous} hitSlop={12} style={styles.skipButton} accessibilityLabel="Previous">
          <Ionicons name="play-skip-back" size={28} color={t.text} />
        </Pressable>
        <Pressable onPress={player.toggle} style={styles.bigPlayWrap} accessibilityLabel={player.isPlaying ? 'Pause' : 'Play'}>
          <LinearGradient
            colors={[mix(t.accent, '#ffffff', 0.14), mix(t.accent, '#000000', 0.34)]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.bigPlay}
          >
            <View style={styles.bigPlayHighlight} pointerEvents="none" />
            <Ionicons
              name={player.isPlaying ? 'pause' : 'play'}
              size={27}
              color="#101014"
              style={{ marginLeft: player.isPlaying ? 0 : 3 }}
            />
          </LinearGradient>
        </Pressable>
        <Pressable onPress={player.next} hitSlop={12} style={styles.skipButton} accessibilityLabel="Next">
          <Ionicons name="play-skip-forward" size={28} color={t.text} />
        </Pressable>
        <Pressable
          onPress={player.cycleRepeat}
          hitSlop={12}
          style={[styles.modeButton, player.repeatMode !== 'off' && styles.modeButtonActive]}
          accessibilityLabel="Repeat mode"
        >
          <Ionicons
            name={player.repeatMode === 'one' ? 'repeat' : 'repeat'}
            size={20}
            color={player.repeatMode === 'off' ? t.text2 : t.accent}
          />
          {player.repeatMode === 'one' && <Text style={styles.repeatBadge}>1</Text>}
        </Pressable>
      </View>
        {queueOpen && (
          <View style={styles.queueSheet}>
            <View style={styles.queueSheetHeader}>
              <Text style={styles.queueSheetTitle}>UP NEXT · QUEUE</Text>
              <Pressable
                onPress={() => setQueueOpen(false)}
                hitSlop={10}
                style={styles.ghostButton}
                accessibilityLabel="Close queue"
              >
                <Ionicons name="chevron-down" size={20} color={t.text2} />
              </Pressable>
            </View>
            <Text style={styles.queueSheetHint}>Hold and drag rows to reorder · tap to play</Text>
            <DraggableFlatList
              data={player.queue}
              keyExtractor={(item) => item.id}
              renderItem={renderQueueRow}
              onDragEnd={({ from, to }) => player.reorderQueue(from, to)}
              containerStyle={styles.queueList}
              showsVerticalScrollIndicator={false}
            />
          </View>
        )}
      </Animated.View>
    </GestureDetector>
  );
}

const createStyles = (t: ReturnType<typeof useTheme>) =>
  StyleSheet.create({
    overlay: {
      ...StyleSheet.absoluteFill,
      zIndex: 100,
      elevation: 100,
      paddingHorizontal: 24,
      paddingTop: 14,
      paddingBottom: 32,
    },
    glowTop: {
      position: 'absolute',
      top: -170,
      alignSelf: 'center',
      opacity: 0.9,
    },
    topRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      height: 44,
    },
    ghostButton: {
      width: 44,
      height: 44,
      borderRadius: 11,
      alignItems: 'center',
      justifyContent: 'center',
    },
    overline: {
      color: t.text3,
      fontSize: 8.5,
      fontFamily: t.fonts.uiBold,
      letterSpacing: 2.4,
    },
    artWrap: {
      alignItems: 'center',
      marginTop: 20,
      marginBottom: 20,
      height: 270,
      justifyContent: 'center',
    },
    artGlow: {
      position: 'absolute',
      opacity: 0.5,
    },
    artFrame: {
      borderRadius: 23.5,
      padding: 1.5,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: withAlpha(t.text, 0.17),
      backgroundColor: withAlpha(t.text, 0.04),
      shadowColor: t.accent,
      shadowOpacity: 0.5,
      shadowRadius: 42,
      shadowOffset: { width: 0, height: 12 },
      elevation: 14,
    },
    eyebrow: {
      color: t.accent,
      fontSize: 8.5,
      fontFamily: t.fonts.uiBold,
      letterSpacing: 2.6,
      textAlign: 'center',
      marginBottom: 5,
      opacity: 0.95,
    },
    title: {
      color: t.text,
      fontSize: 19,
      fontFamily: t.fonts.uiBold,
      letterSpacing: -0.5,
      textAlign: 'center',
      lineHeight: 24,
    },
    artist: {
      color: t.text2,
      fontSize: 12,
      fontFamily: t.fonts.uiMedium,
      textAlign: 'center',
      marginTop: 5,
    },
    seekTouch: {
      height: 30,
      justifyContent: 'center',
      marginTop: 14,
    },
    seekTrack: {
      height: 10,
      borderRadius: 5,
      backgroundColor: withAlpha(t.text, 0.14),
      overflow: 'hidden',
    },
    seekFill: {
      height: 10,
      borderRadius: 5,
    },
    thumb: {
      position: 'absolute',
      top: 7,
      width: 19,
      height: 19,
      marginLeft: -9.5,
      borderRadius: 9.5,
      backgroundColor: '#ffffff',
      shadowOpacity: 0.45,
      shadowRadius: 6,
      shadowOffset: { width: 0, height: 1 },
      elevation: 4,
    },
    times: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      marginTop: 2,
      paddingHorizontal: 2,
    },
    timeText: {
      color: t.text3,
      fontSize: 9.5,
      fontFamily: t.fonts.uiSemiBold,
      fontVariant: ['tabular-nums'],
      letterSpacing: 0.5,
    },
    transport: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginTop: 'auto',
      paddingHorizontal: 6,
    },
    modeButton: {
      width: 42,
      height: 42,
      borderRadius: 50,
      borderWidth: 1,
      borderColor: 'transparent',
      alignItems: 'center',
      justifyContent: 'center',
    },
    modeButtonActive: {
      backgroundColor: t.accentSoft12,
      borderColor: withAlpha(t.accent, 0.34),
    },
    skipButton: {
      width: 44,
      height: 44,
      borderRadius: 22,
      alignItems: 'center',
      justifyContent: 'center',
    },
    bigPlayWrap: {
      width: 62,
      height: 62,
      borderRadius: 31,
      shadowColor: t.accent,
      shadowOpacity: 0.45,
      shadowRadius: 16,
      shadowOffset: { width: 0, height: 6 },
      elevation: 8,
    },
    bigPlay: {
      width: 62,
      height: 62,
      borderRadius: 31,
      alignItems: 'center',
      justifyContent: 'center',
      overflow: 'hidden',
    },
    bigPlayHighlight: {
      position: 'absolute',
      top: 0,
      left: 0,
      right: 0,
      height: 1.5,
      backgroundColor: 'rgba(255,255,255,0.45)',
    },
    queueSheet: {
      position: 'absolute',
      left: 0,
      right: 0,
      bottom: 0,
      top: '18%',
      borderTopLeftRadius: 24,
      borderTopRightRadius: 24,
      borderWidth: StyleSheet.hairlineWidth,
      borderBottomWidth: 0,
      borderColor: t.line,
      backgroundColor: t.bgElev,
      paddingTop: 10,
      paddingHorizontal: 14,
    },
    queueSheetHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      height: 44,
    },
    queueSheetTitle: {
      color: t.text3,
      fontSize: 9,
      fontFamily: t.fonts.uiBold,
      letterSpacing: 2.2,
    },
    queueSheetHint: {
      color: t.text3,
      fontSize: 10,
      fontFamily: t.fonts.uiMedium,
      marginBottom: 8,
    },
    queueList: {
      flex: 1,
    },
    queueRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      paddingVertical: 10,
      paddingHorizontal: 10,
      borderRadius: 13,
      borderWidth: 1,
      borderColor: 'transparent',
      marginBottom: 6,
    },
    queueDragHint: {
      paddingHorizontal: 2,
    },
    queueMeta: {
      flex: 1,
    },
    queueTitle: {
      color: t.text,
      fontSize: 12.5,
      fontFamily: t.fonts.uiSemiBold,
      letterSpacing: -0.1,
    },
    queueArtist: {
      color: t.text3,
      fontSize: 10,
      fontFamily: t.fonts.uiMedium,
      marginTop: 2,
    },
    repeatBadge: {
      position: 'absolute',
      right: 1,
      top: 1,
      color: t.accent,
      fontSize: 9,
      fontFamily: t.fonts.uiBold,
    },
  });
