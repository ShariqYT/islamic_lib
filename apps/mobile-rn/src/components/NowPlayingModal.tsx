/**
 * Now Playing — desktop .deck / ExpandedStage idiom on a phone: ambient
 * accent glow, haloed 22px-radius artwork, deck eyebrow, glowing gradient
 * transport, 10px seek bar with bloom-on-drag thumb.
 */
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  ActivityIndicator,
  Animated,
  Easing,
  Image,
  BackHandler,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNotchSafePadding } from '../theme/safeArea';
import { QueueList, type QueueRowRenderParams } from './QueueList';
import { useTheme } from '../theme/ThemeContext';
import { mix, withAlpha } from '../theme/tokens';
import { usePlayer, type PlayerTrack } from '../player/PlayerContext';
import { useFavorites } from '../favorites';
import { Artwork } from './Artwork';
import { AudioVisualizer } from './AudioVisualizer';
import { usePlaybackSeconds } from '../player/playbackClock';
import { EcosystemPanel, CarModeModal } from './EcosystemPanel';
import { RadialGlow } from './ui';
import { BASE, formatTime, getTrackLyrics, type TrackLyrics } from '../api';
import { EqPanel } from './EqPanel';
import { eqAvailable } from '../eq';
import { getArtworkAccent, getPlayerArtwork } from '../artworkPalette';
import { CastButton } from './CastPlayback';

export function NowPlayingModal() {
  const { width, height } = useWindowDimensions();
  const slide = useRef(new Animated.Value(0)).current;
  const [mounted, setMounted] = useState(false);
  const [reduceMotion, setReduceMotion] = useState(false);
  const t = useTheme();
  const styles = useMemo(() => createStyles(t), [t]);
  const player = usePlayer();
  const [trackWidth, setTrackWidth] = useState(1);
  const [queueOpen, setQueueOpen] = useState(false);
  const [volumeWidth, setVolumeWidth] = useState(1);
  const insets = useSafeAreaInsets();
  const notch = useNotchSafePadding();
  const track = player.currentTrack;
  const localArtworkSource = track?.source.type === 'local' ? track.source.uri : null;
  const [artworkBackdropUri, setArtworkBackdropUri] = useState<string | null>(track?.artworkUrl ?? null);
  const [artworkPalette, setArtworkPalette] = useState<string | null>(null);
  const { isFavorite, toggleFavorite } = useFavorites();
  const favorite = track ? isFavorite(track.id) : false;
  const [lyricsOpen, setLyricsOpen] = useState(false);
  const [eqOpen, setEqOpen] = useState(false);
  const eqSupported = useMemo(() => eqAvailable(), []);
  const [connectOpen, setConnectOpen] = useState(false);
  const [carModeOpen, setCarModeOpen] = useState(false);
  const [lyrics, setLyrics] = useState<TrackLyrics | null>(null);
  const [lyricsLoading, setLyricsLoading] = useState(false);
  const lyricsCache = useRef(new Map<string, TrackLyrics | null>());

  useEffect(() => {
    let cancelled = false;
    setArtworkBackdropUri(track?.artworkUrl ?? null);
    setArtworkPalette(null);
    if (!track) return () => { cancelled = true; };
    void getPlayerArtwork(track)
      .then(async (uri) => {
        if (cancelled) return;
        setArtworkBackdropUri(uri);
        if (uri) {
          const color = await getArtworkAccent(uri);
          if (!cancelled) setArtworkPalette(color);
        }
      })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [track?.id, track?.artworkUrl, localArtworkSource]);

  const renderQueueRow = useCallback(
    ({ item, drag, isActive, getIndex }: QueueRowRenderParams) => {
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
      setLyricsOpen(false);
      setEqOpen(false);
      setConnectOpen(false);
      setCarModeOpen(false);
      return;
    }
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (carModeOpen) {
        setCarModeOpen(false);
        return true;
      }
      if (connectOpen) {
        setConnectOpen(false);
        return true;
      }
      if (eqOpen) {
        setEqOpen(false);
        return true;
      }
      if (queueOpen) {
        setQueueOpen(false);
        return true;
      }
      if (lyricsOpen) {
        setLyricsOpen(false);
        return true;
      }
      player.setExpanded(false);
      return true;
    });
    return () => sub.remove();
  }, [player.expanded, player, queueOpen, lyricsOpen, eqOpen, connectOpen, carModeOpen]);

  useEffect(() => {
    let active = true;
    AccessibilityInfo.isReduceMotionEnabled().then(value => { if (active) setReduceMotion(value); }).catch(() => {});
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduceMotion);
    return () => { active = false; subscription.remove(); };
  }, []);

  useEffect(() => {
    if (player.expanded && track) setMounted(true);
    slide.stopAnimation();
    const animation = Animated.timing(slide, {
      toValue: player.expanded && track ? 1 : 0,
      duration: reduceMotion ? 0 : (player.expanded ? 300 : 220),
      easing: player.expanded ? Easing.out(Easing.cubic) : Easing.in(Easing.cubic),
      useNativeDriver: true,
    });
    animation.start(({ finished }) => { if (finished && (!player.expanded || !track) ) setMounted(false); });
    return () => animation.stop();
  }, [player.expanded, !!track, reduceMotion, slide]);

  // Lyrics — catalog tracks carry published lyrics on the website.
  const onlineSlug = track?.onlineSlug;
  useEffect(() => {
    if (!lyricsOpen) return;
    if (!onlineSlug) {
      setLyrics(null);
      setLyricsLoading(false);
      return;
    }
    const cache = lyricsCache.current;
    if (cache.has(onlineSlug)) {
      setLyrics(cache.get(onlineSlug) ?? null);
      setLyricsLoading(false);
      return;
    }
    let cancelled = false;
    setLyricsLoading(true);
    getTrackLyrics(onlineSlug)
      .then((result) => {
        if (cancelled) return;
        lyricsCache.current.set(onlineSlug, result);
        setLyrics(result);
        setLyricsLoading(false);
      })
      .catch(() => {
        if (cancelled) return;
        setLyrics(null);
        setLyricsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [lyricsOpen, onlineSlug]);

  // Reset lyrics view state when the track changes.
  useEffect(() => {
    setLyrics(null);
    setLyricsLoading(false);
  }, [onlineSlug]);

  const shareTrack = useCallback(async () => {
    if (!track) return;
    const link = track.onlineSlug
      ? ` ${BASE}/tracks/${encodeURIComponent(track.onlineSlug)}`
      : '';
    try {
      await Share.share({ message: `${track.title} — ${track.artist}${link}` });
    } catch {
      /* user dismissed or share failed — ignore */
    }
  }, [track]);

  // Every hook must run on every render. This used to sit below the `return null`
  // guard, so the first tap on the mini player mounted the overlay with one more
  // hook than the previous render and React threw "Rendered more hooks than
  // during the previous render" - seen as an instant crash on Android.
  const positionSec = usePlaybackSeconds();

  if (!mounted || !track) return null;

  const duration = player.durationSec > 0 ? player.durationSec : track.durationMs / 1000;
  const fraction = duration > 0 ? Math.min(1, Math.max(0, positionSec / duration)) : 0;

  // Now Playing is intentionally not swipeable — buttons/back key only.
  return (
    <Animated.View
      pointerEvents={player.expanded ? 'auto' : 'none'}
      style={[
        styles.overlay,
        {
          // Cutout-safe: the reported inset can be shorter than the physical
          // notch, so use the shared helper's measurement as the floor.
          paddingHorizontal: Math.max(16, insets.left, insets.right, (width - 600) / 2),
          transform: [{ translateY: slide.interpolate({ inputRange: [0, 1], outputRange: [height, 0] }) }],
          paddingTop: Math.max(notch.top, 26),
          paddingBottom: Math.max(notch.bottom + 16, 24),
        },
      ]}
      accessibilityViewIsModal
    >
      {/* backdrop: vertical gradient + deck radial accent glow */}
      <LinearGradient
        colors={[mix(artworkPalette ?? t.accent, t.bg, 0.54), t.bg]}
        locations={[0, 0.58]}
        style={StyleSheet.absoluteFill}
      />
      {artworkBackdropUri ? <Image key={artworkBackdropUri} source={{ uri: artworkBackdropUri }} blurRadius={74} style={[StyleSheet.absoluteFill, { opacity: 0.2 }]} pointerEvents="none" /> : null}
      <RadialGlow color={withAlpha(artworkPalette ?? t.accent, 0.24)} size={440} style={styles.glowTop} />

      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ flexGrow: 1 }} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
      {/* top row (Screen 5) */}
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
        <View style={styles.topRowRight}>
          <CastButton
            style={{ width: 44, height: 44 }}
            tintColor={t.text2}
            accessibilityLabel="Choose a Google Cast device"
          />
          <Pressable
            onPress={() => track && toggleFavorite(track.id)}
            hitSlop={12}
            style={styles.ghostButton}
            accessibilityLabel={favorite ? 'Remove from favorites' : 'Add to favorites'}
          >
            <Ionicons name={favorite ? 'heart' : 'heart-outline'} size={21} color={favorite ? t.accent : t.text2} />
          </Pressable>
          <Pressable
            onPress={() => { setQueueOpen((v) => !v); setConnectOpen(false); setEqOpen(false); setLyricsOpen(false); }}
            hitSlop={12}
            style={styles.ghostButton}
            accessibilityLabel={queueOpen ? 'Hide queue' : 'Show queue & lyrics'}
          >
            <Ionicons name="ellipsis-horizontal" size={21} color={queueOpen ? t.accent : t.text2} />
          </Pressable>
        </View>
      </View>

      {/* Hearing Protection Warning Card (only when volume raised > 50%) */}
      {player.earWarningVisible && (
        <View
          style={{
            marginBottom: 10,
            padding: 12,
            borderRadius: 14,
            backgroundColor: t.surface2,
            borderWidth: 1,
            borderColor: 'rgba(245, 158, 11, 0.55)',
            gap: 8,
          }}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
            <Ionicons name="warning" size={16} color="#f59e0b" />
            <Text style={{ color: '#f59e0b', fontSize: 12, fontFamily: t.fonts.uiBold }}>
              High Volume · Hearing Protection
            </Text>
          </View>
          <Text style={{ color: t.text2, fontSize: 11.5, lineHeight: 16 }}>
            Listening above 50% volume for extended periods can cause ear fatigue.
          </Text>
          <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 8 }}>
            <Pressable
              onPress={player.lowerToSafeVolume}
              style={{
                paddingHorizontal: 11,
                paddingVertical: 5,
                borderRadius: 8,
                backgroundColor: t.accent,
              }}
            >
              <Text style={{ color: '#fff', fontSize: 11, fontFamily: t.fonts.uiBold }}>
                Lower to 45%
              </Text>
            </Pressable>
            <Pressable
              onPress={player.dismissEarWarning}
              style={{
                paddingHorizontal: 10,
                paddingVertical: 5,
                borderRadius: 8,
                borderWidth: 1,
                borderColor: t.lineStrong,
              }}
            >
              <Text style={{ color: t.text2, fontSize: 11, fontFamily: t.fonts.uiMedium }}>
                Dismiss
              </Text>
            </Pressable>
          </View>
        </View>
      )}

      {/* artwork with accent halo */}
      <View style={styles.artWrap}>
        <RadialGlow color={t.accentGlow} size={280} style={styles.artGlow} />
        <View style={[styles.artFrame, { shadowColor: artworkPalette ?? t.accent }]}>
          <Artwork seed={track.seed} label={track.title} uri={track.artworkUrl} audioUri={track.source.type === 'local' ? track.source.uri : null} size={Math.max(120, Math.min(310, width - 64, height * 0.36))} radius={20} />
        </View>
      </View>

      {/* meta (Screen 5) */}
      <Text style={styles.title} numberOfLines={2}>
        {track.title}
      </Text>
      <Text style={styles.artist} numberOfLines={1}>
        {track.artist}
      </Text>

      {/* desktop-parity live visualizer */}
      <View style={{ marginBottom: 6 }}>
        <AudioVisualizer
          playing={player.isPlaying}
          mode={player.vizMode}
          seed={track.seed}
          speed={player.speed}
          eqBands={player.eq.bands}
          eqEnabled={player.eq.enabled}
          height={Math.min(136, Math.max(88, height * 0.145))}
          onPressMode={player.cycleVizMode}
        />
      </View>

      {/* seek bar */}
      <View
        onLayout={(e) => setTrackWidth(Math.max(1, e.nativeEvent.layout.width))}
        onStartShouldSetResponder={() => true}
        onMoveShouldSetResponder={() => true}
        onResponderTerminationRequest={() => false}
        onResponderGrant={(e) => {
          if (duration > 0) player.seekTo((e.nativeEvent.locationX / trackWidth) * duration);
        }}
        onResponderMove={(e) => {
          if (duration > 0) player.seekTo((e.nativeEvent.locationX / trackWidth) * duration);
        }}
        style={styles.seekTouch}
        accessibilityLabel="Seek"
        accessibilityRole="adjustable"
      >
        <View style={styles.seekTrack}>
          <LinearGradient
            colors={[t.accent, mix(t.accent, '#4f46e5', 0.3)]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={[styles.seekFill, { width: `${fraction * 100}%` }]}
          />
        </View>
        <View
          pointerEvents="none"
          style={[
            styles.thumb,
            { left: `${fraction * 100}%`, shadowColor: t.accent },
          ]}
        />
      </View>
      <View style={styles.times}>
        <Text style={styles.timeText}>{formatTime(positionSec)}</Text>
        <Text style={styles.timeText}>{formatTime(duration)}</Text>
      </View>

      {/* transport (Screen 5) */}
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
          <Ionicons name="play-skip-back" size={26} color={t.text} />
        </Pressable>
        <Pressable onPress={player.toggle} style={styles.bigPlayWrap} accessibilityLabel={player.isPlaying ? 'Pause' : 'Play'}>
          <LinearGradient
            colors={[t.accent, mix(t.accent, '#4f46e5', 0.38)]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.bigPlay}
          >
            <View style={styles.bigPlayHighlight} pointerEvents="none" />
            <Ionicons
              name={player.isPlaying ? 'pause' : 'play'}
              size={27}
              color="#ffffff"
              style={{ marginLeft: player.isPlaying ? 0 : 3 }}
            />
          </LinearGradient>
        </Pressable>
        <Pressable onPress={player.next} hitSlop={12} style={styles.skipButton} accessibilityLabel="Next">
          <Ionicons name="play-skip-forward" size={26} color={t.text} />
        </Pressable>
        <Pressable
          onPress={player.cycleRepeat}
          hitSlop={12}
          style={[styles.modeButton, player.repeatMode !== 'off' && styles.modeButtonActive]}
          accessibilityLabel="Repeat mode"
        >
          <Ionicons
            name="repeat"
            size={20}
            color={player.repeatMode === 'off' ? t.text2 : t.accent}
          />
          {player.repeatMode === 'one' && <Text style={styles.repeatBadge}>1</Text>}
        </Pressable>
      </View>

      {/* Screen 5 Primary 3-Pill Bar: [ Lyrics ]  [ Spectrum ]  [ Timer ] */}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8, marginTop: 10 }}>
        <Pressable
          onPress={() => { setLyricsOpen(true); setQueueOpen(false); setEqOpen(false); setConnectOpen(false); }}
          style={[
            styles.speedPill,
            { paddingHorizontal: 14, minHeight: 48, borderRadius: 999 },
            lyricsOpen && styles.toolButtonActive,
          ]}
        >
          <Ionicons name="chatbox-ellipses-outline" size={14} color={lyricsOpen ? t.accent : t.text2} />
          <Text style={[styles.speedText, lyricsOpen && { color: t.accent }]}>Lyrics</Text>
        </Pressable>

        <Pressable
          onPress={player.cycleVizMode}
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: 6,
            paddingHorizontal: 16,
            minHeight: 48,
            borderRadius: 999,
            backgroundColor: t.accent,
          }}
        >
          <Ionicons name="pulse" size={15} color="#ffffff" />
          <Text style={{ color: '#ffffff', fontSize: 12, fontFamily: t.fonts.uiBold }}>
            {player.vizMode}
          </Text>
        </Pressable>

        <Pressable
          onPress={player.cycleSleepTimer}
          style={[
            styles.speedPill,
            { paddingHorizontal: 14, minHeight: 48, borderRadius: 999 },
            player.sleepTimerSec != null && styles.toolButtonActive,
          ]}
        >
          <Ionicons
            name={player.sleepTimerSec != null ? 'timer' : 'timer-outline'}
            size={14}
            color={player.sleepTimerSec != null ? t.accent : t.text2}
          />
          <Text style={[styles.speedText, player.sleepTimerSec != null && { color: t.accent }]}>
            {player.sleepTimerSec != null ? `${Math.ceil(player.sleepTimerSec / 60)}m` : 'Timer'}
          </Text>
        </Pressable>
      </View>

      {/* Secondary Studio Tools: Queue & Snapshots | EQ & Sound Modes | Speed | Connect | Car */}
      <View style={[styles.subActions, { marginTop: 8 }]}>
        <Pressable
          onPress={() => { setQueueOpen((v) => !v); setConnectOpen(false); setEqOpen(false); setLyricsOpen(false); }}
          hitSlop={8}
          style={[styles.speedPill, queueOpen && styles.toolButtonActive]}
        >
          <Ionicons name="list" size={14} color={queueOpen ? t.accent : t.text2} />
          <Text style={[styles.speedText, queueOpen && { color: t.accent }]}>
            Queue ({player.queue.length})
          </Text>
        </Pressable>

        <Pressable
          onPress={() => { setEqOpen((v) => !v); setConnectOpen(false); setQueueOpen(false); setLyricsOpen(false); }}
          hitSlop={8}
          style={[styles.speedPill, eqOpen && styles.toolButtonActive]}
        >
          <Ionicons name="options-outline" size={14} color={eqOpen ? t.accent : t.text2} />
          <Text style={[styles.speedText, eqOpen && { color: t.accent }]}>EQ</Text>
        </Pressable>

        <Pressable
          onPress={player.cycleSpeed}
          hitSlop={8}
          style={[styles.speedPill, player.speed !== 1 && styles.toolButtonActive]}
        >
          <Text style={[styles.speedText, player.speed !== 1 && { color: t.accent }]}>{player.speed}×</Text>
        </Pressable>

        <Pressable
          onPress={() => setCarModeOpen(true)}
          hitSlop={8}
          style={styles.toolButton}
        >
          <Ionicons name="car-sport-outline" size={17} color={t.text2} />
        </Pressable>

        <Pressable
          onPress={shareTrack}
          hitSlop={8}
          style={styles.toolButton}
        >
          <Ionicons name="share-social-outline" size={17} color={t.text2} />
        </Pressable>
      </View>

      {/* Volume Row with 1% step buttons */}
      <View style={styles.volumeRow}>
        <Pressable
          onPress={() => player.setVolume(player.volume - 0.01)}
          hitSlop={8}
          accessibilityLabel="Decrease volume by 1%"
        >
          <Ionicons name={player.volume === 0 ? 'volume-mute' : 'volume-low'} size={17} color={t.text3} />
        </Pressable>
        <Pressable
          style={styles.volumeTouch}
          onLayout={(e) => setVolumeWidth(Math.max(1, e.nativeEvent.layout.width))}
          onPress={(e) => {
            const x = e.nativeEvent.locationX;
            player.setVolume(Math.min(1, Math.max(0, x / volumeWidth)));
          }}
          accessibilityRole="adjustable"
          accessibilityLabel="Volume"
        >
          <View style={styles.volumeTrack}>
            <View style={[styles.volumeFill, { width: `${player.volume * 100}%`, backgroundColor: t.accent }]} />
          </View>
          <View style={[styles.volumeThumb, { left: `${player.volume * 100}%` }]} />
        </Pressable>
        <Pressable
          onPress={() => player.setVolume(player.volume + 0.01)}
          hitSlop={8}
          accessibilityLabel="Increase volume by 1%"
        >
          <Text style={styles.volumePct}>{Math.round(player.volume * 100)}%</Text>
        </Pressable>
      </View>

      </ScrollView>

      <CarModeModal visible={carModeOpen} onClose={() => setCarModeOpen(false)} />

      {connectOpen && (
        <View style={styles.queueSheet} accessibilityViewIsModal>
          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 16 }}>
            <EcosystemPanel
              onClose={() => setConnectOpen(false)}
              onOpenCarMode={() => {
                setConnectOpen(false);
                setCarModeOpen(true);
              }}
            />
          </ScrollView>
        </View>
      )}

      {eqOpen && (
        <View style={styles.queueSheet} accessibilityViewIsModal>
          <View style={styles.queueSheetHeader}>
            <Text style={styles.queueSheetTitle}>EQUALIZER</Text>
            <Pressable
              onPress={() => setEqOpen(false)}
              hitSlop={10}
              style={styles.ghostButton}
              accessibilityLabel="Close equalizer"
            >
              <Ionicons name="chevron-down" size={20} color={t.text2} />
            </Pressable>
          </View>
          {eqSupported ? (
            <EqPanel
              snapshot={player.eq}
              onSetBand={player.setEqBand}
              onApplyPreset={player.applyEqPreset}
              onSetEnabled={player.setEqEnabled}
              onReset={player.resetEq}
            />
          ) : (
            <View style={styles.eqUnavailable}>
              <Ionicons name="options-outline" size={22} color={t.text3} />
              <Text style={styles.eqUnavailableTitle}>Equalizer unavailable</Text>
              <Text style={styles.eqUnavailableCopy}>
                This Android device does not provide a compatible system equalizer.
              </Text>
            </View>
          )}
        </View>
      )}
        {lyricsOpen && (
          <View style={styles.queueSheet} accessibilityViewIsModal>
            <View style={styles.queueSheetHeader}>
              <Text style={styles.queueSheetTitle}>
                {lyrics && lyrics.lines.length > 0 ? 'LYRICS · TIMED' : 'LYRICS'}
              </Text>
              <Pressable
                onPress={() => setLyricsOpen(false)}
                hitSlop={10}
                style={styles.ghostButton}
                accessibilityLabel="Close lyrics"
              >
                <Ionicons name="chevron-down" size={20} color={t.text2} />
              </Pressable>
            </View>
            {lyricsLoading ? (
              <ActivityIndicator color={t.accent} style={{ marginTop: 36 }} />
            ) : !lyrics ? (
              <View style={styles.lyricsEmpty}>
                <Ionicons name="mic-off-outline" size={26} color={t.text3} />
                <Text style={styles.lyricsEmptyTitle}>NO LYRICS AVAILABLE</Text>
                <Text style={styles.lyricsEmptyText}>
                  {onlineSlug
                    ? 'No published lyrics for this recording yet.'
                    : 'Lyrics are shown for recordings from the IslamicLib catalog.'}
                </Text>
              </View>
            ) : (
              <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.lyricsScroll}>
                {lyrics.lines.length > 0
                  ? lyrics.lines.map((line, index) => {
                      const positionMs = positionSec * 1000;
                      const next = lyrics.lines[index + 1];
                      const active = positionMs >= line.startMs && (!next || positionMs < next.startMs);
                      return (
                        <View key={`${index}-${line.startMs}`} style={styles.lyricsLineWrap}>
                          {line.transliteration ? (
                            <Text style={[styles.lyricsTransliteration, active && styles.lyricsTransliterationActive]}>
                              {line.transliteration}
                            </Text>
                          ) : null}
                          <Text style={[styles.lyricsLine, active && styles.lyricsLineActive]}>
                            {line.text}
                          </Text>
                          {line.translation ? (
                            <Text style={[styles.lyricsTranslation, active && styles.lyricsTranslationActive]}>
                              {line.translation}
                            </Text>
                          ) : null}
                        </View>
                      );
                    })
                  : lyrics.unsyncedText
                    ? lyrics.unsyncedText.split(/\r?\n/).filter(Boolean).map((line, index) => (
                        <Text key={index} style={styles.lyricsLine}>
                          {line}
                        </Text>
                      ))
                    : <Text style={styles.lyricsEmptyText}>No lyrics published for this recording yet.</Text>}
              </ScrollView>
            )}
          </View>
        )}
        {queueOpen && (
          <View style={styles.queueSheet}>
            {/* Screen 6: Compact Now Playing Header Card */}
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 11,
                paddingHorizontal: 14,
                paddingTop: 12,
                paddingBottom: 10,
              }}
            >
              <Artwork seed={track.seed} label={track.title} uri={track.artworkUrl} audioUri={track.source.type === 'local' ? track.source.uri : null} size={46} radius={11} />
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={{ color: t.text, fontSize: 13.5, fontFamily: t.fonts.uiBold }} numberOfLines={1}>
                  {track.title}
                </Text>
                <Text style={{ color: t.text2, fontSize: 11.5, marginTop: 1 }} numberOfLines={1}>
                  {track.artist}
                </Text>
              </View>
              <Pressable
                onPress={() => player.saveQueueSnapshot(`Queue · ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`)}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 4,
                  paddingHorizontal: 10,
                  height: 30,
                  borderRadius: 999,
                  backgroundColor: t.accentSoft12,
                  borderWidth: 1,
                  borderColor: t.accentSoft20,
                }}
              >
                <Ionicons name="bookmark-outline" size={13} color={t.accent} />
                <Text style={{ color: t.accent, fontSize: 11, fontFamily: t.fonts.uiBold }}>
                  Save
                </Text>
              </Pressable>
              <Pressable
                onPress={() => setQueueOpen(false)}
                hitSlop={10}
                style={styles.ghostButton}
                accessibilityLabel="Close queue"
              >
                <Ionicons name="chevron-down" size={20} color={t.text2} />
              </Pressable>
            </View>

            {/* Screen 6 Segmented Pill Bar: Queue (N) | Lyrics | Clear */}
            <View style={{ flexDirection: 'row', gap: 8, paddingHorizontal: 14, marginBottom: 8 }}>
              <Pressable
                style={{
                  paddingHorizontal: 14,
                  height: 30,
                  borderRadius: 999,
                  backgroundColor: t.accent,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Text style={{ color: '#fff', fontSize: 11.5, fontFamily: t.fonts.uiBold }}>
                  Queue ({player.queue.length})
                </Text>
              </Pressable>
              <Pressable
                onPress={() => {
                  setQueueOpen(false);
                  setLyricsOpen(true);
                }}
                style={{
                  paddingHorizontal: 14,
                  height: 30,
                  borderRadius: 999,
                  backgroundColor: t.surface2,
                  borderWidth: 1,
                  borderColor: t.line,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Text style={{ color: t.text2, fontSize: 11.5, fontFamily: t.fonts.uiMedium }}>
                  Lyrics
                </Text>
              </Pressable>
              <Pressable
                onPress={player.clearQueue}
                style={{
                  paddingHorizontal: 12,
                  height: 30,
                  borderRadius: 999,
                  backgroundColor: t.surface2,
                  borderWidth: 1,
                  borderColor: t.line,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Text style={{ color: t.text2, fontSize: 11.5, fontFamily: t.fonts.uiMedium }}>
                  Clear
                </Text>
              </Pressable>
            </View>

            {/* Saved Queue Snapshots strip */}
            {player.queueSnapshots.length > 0 && (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={{ paddingHorizontal: 14, gap: 6, marginBottom: 8 }}
                style={{ flexGrow: 0 }}
              >
                {player.queueSnapshots.map((snap) => (
                  <View
                    key={snap.id}
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 6,
                      paddingLeft: 10,
                      paddingRight: 6,
                      height: 26,
                      borderRadius: 999,
                      backgroundColor: t.surface,
                      borderWidth: 1,
                      borderColor: t.lineStrong,
                    }}
                  >
                    <Pressable onPress={() => player.loadQueueSnapshot(snap.id)}>
                      <Text style={{ color: t.text, fontSize: 11, fontFamily: t.fonts.uiMedium }}>
                        {snap.name} ({snap.tracks.length})
                      </Text>
                    </Pressable>
                    <Pressable onPress={() => player.deleteQueueSnapshot(snap.id)} hitSlop={6}>
                      <Ionicons name="close-circle" size={14} color={t.text3} />
                    </Pressable>
                  </View>
                ))}
              </ScrollView>
            )}

            <QueueList
              data={player.queue}
              renderItem={renderQueueRow}
              onReorder={(from: number, to: number) => player.reorderQueue(from, to)}
              containerStyle={styles.queueList}
            />
          </View>
        )}
    </Animated.View>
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
      marginTop: 18,
      marginBottom: 22,
      minHeight: 180,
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
      shadowOpacity: 0.24,
      shadowRadius: 24,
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
      fontSize: 26,
      fontFamily: t.fonts.uiBold,
      letterSpacing: -0.7,
      textAlign: 'left',
      lineHeight: 32,
    },
    artist: {
      color: t.text2,
      fontSize: 14,
      fontFamily: t.fonts.uiMedium,
      textAlign: 'left',
      marginTop: 5,
    },
    seekTouch: {
      height: 48,
      justifyContent: 'center',
      marginTop: 8,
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
      top: 14.5,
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
      justifyContent: 'space-evenly',
      flexWrap: 'wrap',
      gap: 4,
      marginTop: 10,
      paddingHorizontal: 2,
    },
    subActions: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
      flexWrap: 'wrap',
      marginTop: 14,
    },
    toolButton: {
      width: 48,
      height: 48,
      borderRadius: 24,
      borderWidth: 1,
      borderColor: t.line,
      backgroundColor: withAlpha(t.text, 0.04),
      alignItems: 'center',
      justifyContent: 'center',
    },
    toolButtonActive: {
      borderColor: withAlpha(t.accent, 0.4),
      backgroundColor: t.accentSoft12,
    },
    speedPill: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 7,
      minHeight: 48,
      borderRadius: 24,
      borderWidth: 1,
      borderColor: t.line,
      backgroundColor: withAlpha(t.text, 0.04),
      paddingHorizontal: 16,
    },
    speedText: {
      color: t.text2,
      fontSize: 12,
      fontFamily: t.fonts.uiBold,
      fontVariant: ['tabular-nums'],
    },
    volumeRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      marginTop: 16,
      paddingHorizontal: 4,
    },
    volumeTouch: {
      flex: 1,
      height: 48,
      justifyContent: 'center',
    },
    volumeTrack: {
      height: 5,
      borderRadius: 2.5,
      backgroundColor: withAlpha(t.text, 0.14),
      overflow: 'hidden',
    },
    volumeFill: {
      height: 5,
      borderRadius: 2.5,
    },
    volumeThumb: {
      position: 'absolute',
      top: 17.5,
      width: 13,
      height: 13,
      marginLeft: -6.5,
      borderRadius: 6.5,
      backgroundColor: '#ffffff',
      shadowColor: '#000',
      shadowOpacity: 0.4,
      shadowRadius: 3,
      elevation: 2,
    },
    volumePct: {
      color: t.text3,
      fontSize: 9.5,
      fontFamily: t.fonts.uiSemiBold,
      fontVariant: ['tabular-nums'],
      width: 26,
      textAlign: 'right',
    },
    gestureHint: {
      color: t.text3,
      fontSize: 9,
      fontFamily: t.fonts.uiMedium,
      letterSpacing: 0.6,
      textAlign: 'center',
      marginTop: 12,
      opacity: 0.75,
    },
    modeButton: {
      width: 48,
      height: 48,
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
      width: 48,
      height: 48,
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
    topRowRight: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 2,
    },
    lyricsScroll: {
      paddingBottom: 26,
      paddingTop: 4,
    },
    lyricsLineWrap: {
      marginBottom: 14,
    },
    lyricsLine: {
      color: t.text2,
      fontSize: 15,
      fontFamily: t.fonts.uiMedium,
      lineHeight: 23,
    },
    lyricsLineActive: {
      color: t.accent,
      fontFamily: t.fonts.uiBold,
    },
    lyricsTransliteration: {
      color: t.text3,
      fontSize: 11,
      fontFamily: t.fonts.ui,
      fontStyle: 'italic',
      lineHeight: 16,
      marginBottom: 1,
    },
    lyricsTransliterationActive: {
      color: withAlpha(t.accent, 0.8),
    },
    lyricsTranslation: {
      color: t.text3,
      fontSize: 11.5,
      fontFamily: t.fonts.ui,
      lineHeight: 17,
      marginTop: 2,
    },
    lyricsTranslationActive: {
      color: withAlpha(t.accent, 0.75),
    },
    lyricsEmpty: {
      alignItems: 'center',
      paddingTop: 44,
      gap: 8,
      paddingHorizontal: 32,
    },
    lyricsEmptyTitle: {
      color: t.text3,
      fontSize: 9,
      fontFamily: t.fonts.uiBold,
      letterSpacing: 2.2,
    },
    lyricsEmptyText: {
      color: t.text2,
      fontSize: 12,
      fontFamily: t.fonts.ui,
      textAlign: 'center',
      lineHeight: 18,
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
    eqUnavailable: {
      minHeight: 170,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: 24,
      gap: 8,
    },
    eqUnavailableTitle: {
      color: t.text,
      fontSize: 14,
      fontFamily: t.fonts.uiSemiBold,
    },
    eqUnavailableCopy: {
      color: t.text2,
      fontSize: 12,
      lineHeight: 18,
      textAlign: 'center',
      maxWidth: 280,
    },
  });
