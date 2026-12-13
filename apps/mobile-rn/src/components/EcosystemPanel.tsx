import React, { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Linking,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import { LinearGradient } from 'expo-linear-gradient';
import { useTheme } from '../theme/ThemeContext';
import { mix, withAlpha } from '../theme/tokens';
import { usePlayer, type PlayerTrack } from '../player/PlayerContext';
import { useFavorites } from '../favorites';
import { artworkUrl, type OnlineTrack } from '../api';

function onlineToPlayerTrack(t: OnlineTrack): PlayerTrack {
  return {
    id: `online:${t.id}`,
    title: t.title,
    artist: t.artist,
    durationMs: (t.durationSeconds || 0) * 1000,
    source: { type: 'remote', slug: t.slug },
    seed: t.slug || t.id,
    artworkUrl: artworkUrl(t),
    onlineId: t.id,
    onlineSlug: t.slug,
  };
}
import {
  formatTime,
  getCloudPlayerState,
  saveCloudPlayerState,
} from '../api';
import { Artwork } from './Artwork';
import { AudioVisualizer } from './AudioVisualizer';
import { usePlaybackSeconds } from '../player/playbackClock';
import { CastButton } from './CastPlayback';

export function EcosystemPanel({
  onClose,
  onOpenCarMode,
}: {
  onClose: () => void;
  onOpenCarMode: () => void;
}) {
  const t = useTheme();
  const styles = useMemo(() => createStyles(t), [t]);
  const player = usePlayer();
  const [syncing, setSyncing] = useState<'push' | 'pull' | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const track = player.currentTrack;

  const handlePushToCloud = useCallback(async () => {
    if (!track) {
      setStatusMsg('Play a recording first to hand off to Desktop or Web.');
      return;
    }
    const queue = player.queue.length ? player.queue : [track];
    const trackIds = queue.map((item) => item.onlineId ?? item.id.replace(/^online:/, ''));
    const currentIndex = Math.max(
      0,
      queue.findIndex((item) => item.id === track.id),
    );
    setSyncing('push');
    setStatusMsg(null);
    try {
      const ok = await saveCloudPlayerState({
        trackIds,
        currentIndex,
        positionSeconds: Math.min(7200, Math.floor(player.getPosition() || 0)),
        volume: player.volume,
        shuffle: player.shuffle,
        repeat: player.repeatMode,
      });
      if (ok) {
        setStatusMsg(
          `Handed off "${track.title}" (${formatTime(player.getPosition())}) to IslamicLib Connect.`,
        );
      } else {
        setStatusMsg('Sign in under Settings to sync playback across devices.');
      }
    } catch {
      setStatusMsg('Could not reach IslamicLib Connect right now.');
    } finally {
      setSyncing(null);
    }
  }, [player, track]);

  const handlePullFromCloud = useCallback(async () => {
    setSyncing('pull');
    setStatusMsg(null);
    try {
      const state = await getCloudPlayerState();
      if (!state || !state.tracks.length) {
        setStatusMsg('No active cloud session found on your Desktop or Web player.');
        return;
      }
      const playables = state.tracks.map(onlineToPlayerTrack);
      const idx = Math.min(Math.max(0, state.currentIndex), playables.length - 1);
      const target = playables[idx]!;
      player.playQueue(playables, idx, state.positionSeconds);
      setStatusMsg(
        `Resumed "${target.title}" at ${formatTime(state.positionSeconds)} from Desktop/Web.`,
      );
    } catch {
      setStatusMsg('Could not pull session from IslamicLib Connect.');
    } finally {
      setSyncing(null);
    }
  }, [player]);

  const openDeviceAudioSettings = useCallback(() => {
    if (Platform.OS === 'android') {
      Linking.sendIntent('android.settings.BLUETOOTH_SETTINGS').catch(() => {
        Linking.openSettings().catch(() => {});
      });
    } else {
      Linking.openSettings().catch(() => {});
    }
  }, []);

  return (
    <View style={styles.card}>
      <View style={styles.headerRow}>
        <View style={{ flex: 1 }}>
          <Text style={styles.overline}>ECOSYSTEM & CONNECTIVITY</Text>
          <Text style={styles.title}>Playback & connectivity</Text>
        </View>
        <Pressable
          onPress={onClose}
          hitSlop={10}
          style={styles.closeBtn}
          accessibilityLabel="Close Connect panel"
        >
          <Ionicons name="close" size={16} color={t.text2} />
        </Pressable>
      </View>

      {/* Cast discovery and Android's speaker/Bluetooth output settings. */}
      <View style={styles.ecoGrid}>
        <Pressable
          onPress={onOpenCarMode}
          style={[styles.ecoTile, { borderColor: t.accent, backgroundColor: t.accentSoft12 }]}
          accessibilityRole="button"
          accessibilityLabel="Open Car Mode driving view"
        >
          <View style={[styles.ecoIconWrap, { backgroundColor: t.accent }]}>
            <Ionicons name="car-sport" size={18} color="#101014" />
          </View>
          <Text style={styles.ecoTileTitle}>Car Mode</Text>
          <Text style={styles.ecoTileSub}>In-app driving view</Text>
        </Pressable>

        <View style={styles.ecoTile}>
          <View style={[styles.ecoIconWrap, { width: 42, height: 40, backgroundColor: t.accentSoft12 }]}>
            <CastButton style={{ width: 42, height: 40 }} tintColor={t.accent} accessibilityLabel="Choose a Google Cast device" />
          </View>
          <Text style={styles.ecoTileTitle}>Google Cast</Text>
          <Text style={styles.ecoTileSub}>Chromecast & speakers</Text>
        </View>

        <Pressable onPress={openDeviceAudioSettings} style={styles.ecoTile} accessibilityRole="button" accessibilityLabel="Open Android Bluetooth audio settings">
          <View style={styles.ecoIconWrap}><Ionicons name="bluetooth" size={18} color={t.accent} /></View>
          <Text style={styles.ecoTileTitle}>Device audio</Text>
          <Text style={styles.ecoTileSub}>Speaker & Bluetooth</Text>
        </Pressable>
      </View>

      {/* 2. IslamicLib Connect — Cross-Device Handoff */}
      <View style={styles.handoffSection}>
        <Text style={styles.overline}>ISLAMICLIB CONNECT · HANDOFF</Text>
        <Text style={styles.subCopy}>
          Continue listening seamlessly between Android, Windows Desktop and Web at your exact timestamp ({formatTime(player.getPosition())}).
        </Text>
        <View style={styles.handoffButtons}>
          <Pressable
            onPress={handlePushToCloud}
            disabled={syncing !== null}
            style={styles.handoffBtn}
            accessibilityRole="button"
          >
            {syncing === 'push' ? (
              <ActivityIndicator size="small" color={t.accent} />
            ) : (
              <Ionicons name="cloud-upload-outline" size={17} color={t.accent} />
            )}
            <View style={{ flex: 1 }}>
              <Text style={styles.handoffBtnTitle}>Send to Desktop / Web</Text>
              <Text style={styles.handoffBtnSub} numberOfLines={1}>
                Push {track ? `"${track.title}"` : 'queue'} ({formatTime(player.getPosition())})
              </Text>
            </View>
          </Pressable>

          <Pressable
            onPress={handlePullFromCloud}
            disabled={syncing !== null}
            style={styles.handoffBtn}
            accessibilityRole="button"
          >
            {syncing === 'pull' ? (
              <ActivityIndicator size="small" color={t.accent} />
            ) : (
              <Ionicons name="cloud-download-outline" size={17} color={t.accent} />
            )}
            <View style={{ flex: 1 }}>
              <Text style={styles.handoffBtnTitle}>Resume from Desktop / Web</Text>
              <Text style={styles.handoffBtnSub} numberOfLines={1}>
                Pull active track & timestamp to phone
              </Text>
            </View>
          </Pressable>
        </View>

        {statusMsg ? <Text style={styles.statusText}>{statusMsg}</Text> : null}
      </View>
    </View>
  );
}

/**
 * Full-Screen Automotive / Driving Mode (Android Auto & CarPlay style)
 * Giant zero-distraction touch targets, high-contrast typography, +/-15s seek,
 * and instant voice/visualizer feedback.
 */
export function CarModeModal({
  visible,
  onClose,
}: {
  visible: boolean;
  onClose: () => void;
}) {
  const t = useTheme();
  const styles = useMemo(() => createCarStyles(t), [t]);
  const player = usePlayer();
  const { isFavorite, toggleFavorite } = useFavorites();
  const track = player.currentTrack;
  const favorite = track ? isFavorite(track.id) : false;
  // Car mode is a live seek surface; it subscribes to the playhead itself
  // instead of making every player consumer re-render on each tick.
  const positionSec = usePlaybackSeconds();

  if (!visible || !track) return null;

  const duration = player.durationSec > 0 ? player.durationSec : (track.durationMs / 1000) || 1;
  const pct = Math.min(100, Math.max(0, (positionSec / duration) * 100));

  return (
    <Modal
      visible={visible}
      animationType="fade"
      presentationStyle="fullScreen"
      onRequestClose={onClose}
    >
      <SafeAreaView style={styles.root} edges={['top', 'bottom', 'left', 'right']}>
        <LinearGradient
          colors={[mix(t.accent, '#08090d', 0.82), '#07080c']}
          style={StyleSheet.absoluteFill}
        />

        <ScrollView style={{ flex: 1, width: '100%', maxWidth: 720, alignSelf: 'center' }} contentContainerStyle={styles.carContent}>
        {/* Top Bar */}
        <View style={styles.topBar}>
          <View style={styles.carBadge}>
            <Ionicons name="car-sport" size={16} color="#101014" />
            <Text style={styles.carBadgeText} numberOfLines={1} adjustsFontSizeToFit>CAR MODE · DRIVING VIEW</Text>
          </View>
          <Pressable
            onPress={onClose}
            style={styles.exitBtn}
            accessibilityRole="button"
            accessibilityLabel="Exit Car Mode"
          >
            <Ionicons name="close" size={20} color="#ffffff" />
            <Text style={styles.exitBtnText}>Exit</Text>
          </Pressable>
        </View>

        {/* Track Identity */}
        <View style={styles.heroRow}>
          <Artwork seed={track.seed} label={track.title} uri={track.artworkUrl} size={96} radius={20} />
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={styles.reciter} numberOfLines={1}>
              {track.artist.toUpperCase()}
            </Text>
            <Text style={styles.trackTitle} numberOfLines={2}>
              {track.title}
            </Text>
          </View>
        </View>

        {/* Live Visualizer + Giant Progress Bar */}
        <View style={styles.vizWrap}>
          <AudioVisualizer
            playing={player.isPlaying}
            mode={player.vizMode}
            seed={track.seed}
            speed={player.speed}
            eqBands={player.eq.bands}
            eqEnabled={player.eq.enabled}
            height={54}
            onPressMode={player.cycleVizMode}
          />
          <View style={styles.progressTrack}>
            <View style={[styles.progressFill, { width: `${pct}%`, backgroundColor: t.accent }]} />
          </View>
          <View style={styles.timeRow}>
            <Text style={styles.timeText}>{formatTime(positionSec)}</Text>
            <Text style={styles.speedIndicator}>{player.speed}× SPEED</Text>
            <Text style={styles.timeText}>{formatTime(duration)}</Text>
          </View>
        </View>

        {/* Oversized Automotive Transport Controls */}
        <View style={styles.controlsGrid}>
          <Pressable
            onPress={() => player.seekTo(Math.max(0, positionSec - 15))}
            style={styles.secondaryBigBtn}
            accessibilityLabel="Rewind 15 seconds"
          >
            <Ionicons name="play-back" size={28} color="#ffffff" />
            <Text style={styles.secondaryBtnLabel}>-15s</Text>
          </Pressable>

          <Pressable
            onPress={player.previous}
            style={styles.secondaryBigBtn}
            accessibilityLabel="Previous track"
          >
            <Ionicons name="play-skip-back" size={32} color="#ffffff" />
            <Text style={styles.secondaryBtnLabel}>Prev</Text>
          </Pressable>

          <Pressable
            onPress={player.toggle}
            style={[styles.primaryPlayBtn, { backgroundColor: t.accent }]}
            accessibilityLabel={player.isPlaying ? 'Pause' : 'Play'}
          >
            <Ionicons
              name={player.isPlaying ? 'pause' : 'play'}
              size={44}
              color="#101014"
              style={{ marginLeft: player.isPlaying ? 0 : 4 }}
            />
          </Pressable>

          <Pressable
            onPress={player.next}
            style={styles.secondaryBigBtn}
            accessibilityLabel="Next track"
          >
            <Ionicons name="play-skip-forward" size={32} color="#ffffff" />
            <Text style={styles.secondaryBtnLabel}>Next</Text>
          </Pressable>

          <Pressable
            onPress={() => player.seekTo(Math.min(duration, positionSec + 15))}
            style={styles.secondaryBigBtn}
            accessibilityLabel="Fast forward 15 seconds"
          >
            <Ionicons name="play-forward" size={28} color="#ffffff" />
            <Text style={styles.secondaryBtnLabel}>+15s</Text>
          </Pressable>
        </View>

        {/* Bottom Giant Quick Row */}
        <View style={styles.bottomBar}>
          <Pressable
            onPress={() => toggleFavorite(track.id)}
            style={[
              styles.bottomPill,
              favorite && { borderColor: t.accent, backgroundColor: t.accentSoft12 },
            ]}
            accessibilityLabel={favorite ? 'Remove from favorites' : 'Save to favorites'}
          >
            <Ionicons name={favorite ? 'heart' : 'heart-outline'} size={20} color={t.accent} />
            <Text style={styles.bottomPillText} numberOfLines={1} adjustsFontSizeToFit>{favorite ? 'Saved' : 'Like'}</Text>
          </Pressable>
          <Pressable onPress={player.cycleSpeed} style={styles.bottomPill}>
            <Ionicons name="speedometer-outline" size={20} color={t.accent} />
            <Text style={styles.bottomPillText} numberOfLines={1} adjustsFontSizeToFit>Speed {player.speed}×</Text>
          </Pressable>
          <Pressable onPress={player.cycleRepeat} style={styles.bottomPill}>
            <Ionicons name="repeat" size={20} color={t.accent} />
            <Text style={styles.bottomPillText} numberOfLines={1} adjustsFontSizeToFit>Repeat: {player.repeatMode.toUpperCase()}</Text>
          </Pressable>
        </View>
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}

const createStyles = (t: ReturnType<typeof useTheme>) =>
  StyleSheet.create({
    card: {
      gap: 12,
    },
    headerRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    overline: {
      color: t.text3,
      fontSize: 9.5,
      fontFamily: t.fonts.uiBold,
      letterSpacing: 1.5,
    },
    title: {
      color: t.text,
      fontSize: 15,
      fontFamily: t.fonts.uiBold,
      marginTop: 2,
    },
    closeBtn: {
      width: 28,
      height: 28,
      borderRadius: 14,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: withAlpha(t.text, 0.06),
    },
    ecoGrid: {
      flexDirection: 'row',
      gap: 8,
    },
    ecoTile: {
      flex: 1,
      padding: 10,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: t.line,
      backgroundColor: withAlpha(t.text, 0.04),
      gap: 4,
    },
    ecoIconWrap: {
      width: 32,
      height: 32,
      borderRadius: 10,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: withAlpha(t.text, 0.07),
      marginBottom: 2,
    },
    ecoTileTitle: {
      color: t.text,
      fontSize: 12,
      fontFamily: t.fonts.uiBold,
    },
    ecoTileSub: {
      color: t.text3,
      fontSize: 10,
      fontFamily: t.fonts.uiMedium,
    },
    handoffSection: {
      paddingTop: 10,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: t.line,
      gap: 8,
    },
    subCopy: {
      color: t.text2,
      fontSize: 11.5,
      lineHeight: 16,
    },
    handoffButtons: {
      gap: 8,
    },
    handoffBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      paddingVertical: 10,
      paddingHorizontal: 12,
      borderRadius: 11,
      borderWidth: 1,
      borderColor: t.lineStrong,
      backgroundColor: withAlpha(t.text, 0.04),
    },
    handoffBtnTitle: {
      color: t.text,
      fontSize: 12.5,
      fontFamily: t.fonts.uiSemiBold,
    },
    handoffBtnSub: {
      color: t.text3,
      fontSize: 10.5,
      marginTop: 1,
    },
    statusText: {
      color: t.accent,
      fontSize: 11.5,
      fontFamily: t.fonts.uiMedium,
      marginTop: 2,
    },
  });

const createCarStyles = (t: ReturnType<typeof useTheme>) =>
  StyleSheet.create({
    root: {
      flex: 1,
      backgroundColor: '#07080c',
    },
    carContent: {
      flexGrow: 1,
      paddingHorizontal: 22,
      paddingVertical: 14,
      justifyContent: 'space-between',
      gap: 24,
    },
    topBar: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    carBadge: {
      flexShrink: 1,
      minWidth: 0,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      paddingHorizontal: 14,
      paddingVertical: 7,
      borderRadius: 99,
      backgroundColor: t.accent,
    },
    carBadgeText: {
      color: '#101014',
      fontSize: 12,
      fontFamily: t.fonts.uiBold,
      letterSpacing: 1.1,
    },
    exitBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      paddingHorizontal: 16,
      paddingVertical: 10,
      borderRadius: 14,
      backgroundColor: 'rgba(255,255,255,0.12)',
    },
    exitBtnText: {
      color: '#ffffff',
      fontSize: 14,
      fontFamily: t.fonts.uiBold,
    },
    heroRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 18,
    },
    reciter: {
      color: t.accent,
      fontSize: 14,
      fontFamily: t.fonts.uiBold,
      letterSpacing: 1.4,
      marginBottom: 6,
    },
    trackTitle: {
      color: '#ffffff',
      fontSize: 28,
      lineHeight: 34,
      fontFamily: t.fonts.uiBold,
    },
    vizWrap: {
      gap: 12,
    },
    progressTrack: {
      height: 12,
      borderRadius: 6,
      backgroundColor: 'rgba(255,255,255,0.14)',
      overflow: 'hidden',
    },
    progressFill: {
      height: '100%',
      borderRadius: 6,
    },
    timeRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
    },
    timeText: {
      color: '#ffffff',
      fontSize: 16,
      fontFamily: t.fonts.uiBold,
    },
    speedIndicator: {
      color: t.accent,
      fontSize: 13,
      fontFamily: t.fonts.uiBold,
      letterSpacing: 1.2,
    },
    controlsGrid: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 10,
    },
    secondaryBigBtn: {
      flex: 1,
      minWidth: 0,
      height: 76,
      borderRadius: 18,
      backgroundColor: 'rgba(255,255,255,0.1)',
      borderWidth: 1,
      borderColor: 'rgba(255,255,255,0.16)',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 4,
    },
    secondaryBtnLabel: {
      color: '#d4d4d8',
      fontSize: 11,
      fontFamily: t.fonts.uiBold,
    },
    primaryPlayBtn: {
      flex: 1.35,
      minWidth: 0,
      maxWidth: 92,
      aspectRatio: 1,
      borderRadius: 46,
      alignItems: 'center',
      justifyContent: 'center',
      shadowColor: '#000',
      shadowOpacity: 0.45,
      shadowRadius: 16,
      elevation: 8,
    },
    bottomBar: {
      flexDirection: 'row',
      gap: 8,
    },
    bottomPill: {
      flex: 1,
      minWidth: 0,
      paddingHorizontal: 4,
      height: 54,
      borderRadius: 16,
      backgroundColor: 'rgba(255,255,255,0.09)',
      borderWidth: 1,
      borderColor: 'rgba(255,255,255,0.14)',
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 4,
    },
    bottomPillText: {
      flexShrink: 1,
      color: '#ffffff',
      fontSize: 14,
      fontFamily: t.fonts.uiBold,
    },
  });
