/**
 * Now Playing — desktop .deck / ExpandedStage idiom on a phone: ambient
 * accent glow, haloed 22px-radius artwork, deck eyebrow, glowing gradient
 * transport, 10px seek bar with bloom-on-drag thumb.
 */
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  BackHandler,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import DraggableFlatList, { type RenderItemParams } from 'react-native-draggable-flatlist';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../theme/ThemeContext';
import { mix, withAlpha } from '../theme/tokens';
import { usePlayer, type PlayerTrack } from '../player/PlayerContext';
import { useFavorites } from '../favorites';
import { Artwork } from './Artwork';
import { AudioVisualizer } from './AudioVisualizer';
import { EqPanel } from './EqPanel';
import { EcosystemPanel, CarModeModal } from './EcosystemPanel';
import { RadialGlow } from './ui';
import { BASE, formatTime, getTrackLyrics, type TrackLyrics } from '../api';

export function NowPlayingModal() {
  const t = useTheme();
  const styles = useMemo(() => createStyles(t), [t]);
  const player = usePlayer();
  const [trackWidth, setTrackWidth] = useState(1);
  const [queueOpen, setQueueOpen] = useState(false);
  const [volumeWidth, setVolumeWidth] = useState(1);
  const insets = useSafeAreaInsets();
  const track = player.currentTrack;
  const { isFavorite, toggleFavorite } = useFavorites();
  const favorite = track ? isFavorite(track.id) : false;
  const [lyricsOpen, setLyricsOpen] = useState(false);
  const [eqOpen, setEqOpen] = useState(false);
  const [connectOpen, setConnectOpen] = useState(false);
  const [carModeOpen, setCarModeOpen] = useState(false);
  const [lyrics, setLyrics] = useState<TrackLyrics | null>(null);
  const [lyricsLoading, setLyricsLoading] = useState(false);
  const lyricsCache = useRef(new Map<string, TrackLyrics | null>());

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

  if (!player.expanded || !track) return null;

  const duration = player.durationSec > 0 ? player.durationSec : track.durationMs / 1000;
  const fraction = duration > 0 ? Math.min(1, Math.max(0, player.positionSec / duration)) : 0;

  // Now Playing is intentionally not swipeable — buttons/back key only.
  return (
    <View style={[styles.overlay, { paddingTop: Math.max(insets.top + 6, 20) }]} accessibilityViewIsModal>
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
        <View style={styles.topRowRight}>
          <Pressable
            onPress={() => { setConnectOpen((v) => !v); setEqOpen(false); setQueueOpen(false); setLyricsOpen(false); }}
            hitSlop={12}
            style={styles.ghostButton}
            accessibilityLabel="Connect, Cast, Car Mode & Watch"
            accessibilityRole="button"
          >
            <Ionicons name="tv-outline" size={20} color={connectOpen ? t.accent : t.text2} />
          </Pressable>
          <Pressable
            onPress={() => setCarModeOpen(true)}
            hitSlop={12}
            style={styles.ghostButton}
            accessibilityLabel="Open Car Mode driving view"
            accessibilityRole="button"
          >
            <Ionicons name="car-sport-outline" size={21} color={carModeOpen ? t.accent : t.text2} />
          </Pressable>
          <Pressable
            onPress={() => { setLyricsOpen((v) => !v); setConnectOpen(false); setEqOpen(false); setQueueOpen(false); }}
            hitSlop={12}
            style={styles.ghostButton}
            accessibilityLabel={lyricsOpen ? 'Hide lyrics' : 'Show lyrics'}
            accessibilityRole="button"
          >
            <Ionicons name="mic-outline" size={21} color={lyricsOpen ? t.accent : t.text2} />
          </Pressable>
          <Pressable
            onPress={() => { setQueueOpen((v) => !v); setConnectOpen(false); setEqOpen(false); setLyricsOpen(false); }}
            hitSlop={12}
            style={styles.ghostButton}
            accessibilityLabel={queueOpen ? 'Hide queue' : 'Show queue'}
            accessibilityRole="button"
          >
            <Ionicons name="list" size={22} color={queueOpen ? t.accent : t.text2} />
          </Pressable>
        </View>
      </View>

      {/* artwork with accent halo */}
      <View style={styles.artWrap}>
        <RadialGlow color={t.accentGlow} size={300} style={styles.artGlow} />
        <View style={styles.artFrame}>
          <Artwork seed={track.seed} label={track.title} size={184} radius={22} />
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

      {/* desktop-parity live visualizer */}
      <View style={{ marginBottom: 8 }}>
        <AudioVisualizer
          playing={player.isPlaying}
          mode={player.vizMode}
          seed={track.seed}
          speed={player.speed}
          eqBands={player.eq.bands}
          eqEnabled={player.eq.enabled}
          height={60}
          onPressMode={player.cycleVizMode}
        />
      </View>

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

      {/* subactions — desktop parity: favorite, EQ, visualizer, speed, sleep, share */}
      <View style={styles.subActions}>
        <Pressable
          onPress={() => track && toggleFavorite(track.id)}
          hitSlop={10}
          style={[styles.toolButton, favorite && styles.toolButtonActive]}
          accessibilityLabel={favorite ? 'Remove from favorites' : 'Add to favorites'}
          accessibilityRole="button"
          accessibilityState={{ selected: favorite }}
        >
          <Ionicons name={favorite ? 'heart' : 'heart-outline'} size={18} color={favorite ? t.accent : t.text2} />
        </Pressable>

        <Pressable
          onPress={() => { setEqOpen((v) => !v); setConnectOpen(false); setQueueOpen(false); setLyricsOpen(false); }}
          hitSlop={8}
          style={[styles.speedPill, (player.eq.enabled || eqOpen) && styles.toolButtonActive]}
          accessibilityLabel="Open five-band equalizer"
          accessibilityRole="button"
        >
          <Ionicons name="options-outline" size={15} color={player.eq.enabled || eqOpen ? t.accent : t.text2} />
          <Text style={[styles.speedText, (player.eq.enabled || eqOpen) && { color: t.accent }]}>EQ</Text>
        </Pressable>

        <Pressable
          onPress={player.cycleVizMode}
          hitSlop={8}
          style={styles.speedPill}
          accessibilityLabel={`Visualizer style ${player.vizMode}`}
          accessibilityRole="button"
        >
          <Ionicons name="pulse-outline" size={15} color={t.accent} />
          <Text style={styles.speedText}>{player.vizMode}</Text>
        </Pressable>

        <Pressable
          onPress={player.cycleSpeed}
          hitSlop={8}
          style={[styles.speedPill, player.speed !== 1 && styles.toolButtonActive]}
          accessibilityLabel={`Playback speed ${player.speed}x`}
          accessibilityRole="button"
        >
          <Ionicons name="speedometer-outline" size={15} color={player.speed !== 1 ? t.accent : t.text2} />
          <Text style={[styles.speedText, player.speed !== 1 && { color: t.accent }]}>{player.speed}×</Text>
        </Pressable>

        <Pressable
          onPress={player.cycleSleepTimer}
          hitSlop={8}
          style={[styles.speedPill, player.sleepTimerSec != null && styles.toolButtonActive]}
          accessibilityLabel={player.sleepTimerSec != null ? `Sleep timer ${Math.ceil(player.sleepTimerSec / 60)} minutes` : 'Sleep timer off'}
          accessibilityRole="button"
        >
          <Ionicons name={player.sleepTimerSec != null ? 'moon' : 'moon-outline'} size={15} color={player.sleepTimerSec != null ? t.accent : t.text2} />
          <Text style={[styles.speedText, player.sleepTimerSec != null && { color: t.accent }]}>
            {player.sleepTimerSec != null ? `${Math.ceil(player.sleepTimerSec / 60)}m` : 'Sleep'}
          </Text>
        </Pressable>

        <Pressable
          onPress={shareTrack}
          hitSlop={10}
          style={styles.toolButton}
          accessibilityLabel="Share this recording"
          accessibilityRole="button"
        >
          <Ionicons name="share-outline" size={18} color={t.text2} />
        </Pressable>
      </View>

      {/* volume — desktop range slider idiom */}
      <View style={styles.volumeRow}>
        <Ionicons name={player.volume === 0 ? 'volume-mute' : 'volume-medium'} size={17} color={t.text3} />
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
        <Text style={styles.volumePct}>{Math.round(player.volume * 100)}</Text>
      </View>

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
            <Text style={styles.queueSheetTitle}>EQUALIZER · 5 BANDS</Text>
            <Pressable
              onPress={() => setEqOpen(false)}
              hitSlop={10}
              style={styles.ghostButton}
              accessibilityLabel="Close equalizer"
            >
              <Ionicons name="chevron-down" size={20} color={t.text2} />
            </Pressable>
          </View>
          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 20 }}>
            <EqPanel
              snapshot={player.eq}
              onSetBand={player.setEqBand}
              onApplyPreset={player.applyEqPreset}
              onSetEnabled={player.setEqEnabled}
              onReset={player.resetEq}
            />
          </ScrollView>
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
                      const positionMs = player.positionSec * 1000;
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
    </View>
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
      marginTop: 8,
      marginBottom: 8,
      flex: 1,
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
      marginTop: 10,
      paddingHorizontal: 6,
    },
    subActions: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 14,
      marginTop: 14,
    },
    toolButton: {
      width: 42,
      height: 42,
      borderRadius: 21,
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
      height: 42,
      borderRadius: 21,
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
      height: 30,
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
      top: 10.5,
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
  });
