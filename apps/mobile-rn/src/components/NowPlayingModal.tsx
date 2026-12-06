/**
 * Now Playing — immersive full-screen stage. Ambient gradient backdrop,
 * haloed artwork with gold rim, accurate seek bar, transport with
 * shuffle + repeat (off / all / one). Close with the chevron or the
 * Android back button.
 */
import React, { useEffect, useState } from 'react';
import {
  BackHandler,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { palette, serif } from '../theme';
import { usePlayer } from '../player/PlayerContext';
import { Artwork } from './Artwork';
import { formatTime } from '../api';

export function NowPlayingModal() {
  const player = usePlayer();
  const [trackWidth, setTrackWidth] = useState(1);
  const track = player.currentTrack;

  useEffect(() => {
    if (!player.expanded) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      player.setExpanded(false);
      return true;
    });
    return () => sub.remove();
  }, [player.expanded, player]);

  if (!player.expanded || !track) return null;

  const duration = player.durationSec > 0 ? player.durationSec : track.durationMs / 1000;
  const fraction = duration > 0 ? Math.min(1, Math.max(0, player.positionSec / duration)) : 0;

  return (
    <View style={styles.overlay} accessibilityViewIsModal>
      <LinearGradient
        colors={['#152B21', '#0E1B15', '#08110D']}
        locations={[0, 0.45, 1]}
        style={StyleSheet.absoluteFill}
      />

      {/* top row */}
      <View style={styles.topRow}>
        <Pressable onPress={() => player.setExpanded(false)} hitSlop={12} style={styles.ghostButton} accessibilityLabel="Collapse player">
          <Ionicons name="chevron-down" size={26} color={palette.text} />
        </Pressable>
        <Text style={styles.overline}>NOW PLAYING</Text>
        <View style={styles.ghostButton} />
      </View>

      {/* artwork */}
      <View style={styles.artWrap}>
        <View style={styles.artHalo}>
          <Artwork seed={track.seed} label={track.title} size={268} radius={24} />
        </View>
      </View>

      {/* meta */}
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
      >
        <View style={styles.seekTrack}>
          <View style={[styles.seekFill, { width: `${fraction * 100}%` }]} />
        </View>
      </Pressable>
      <View style={styles.times}>
        <Text style={styles.timeText}>{formatTime(player.positionSec)}</Text>
        <Text style={styles.timeText}>{formatTime(duration)}</Text>
      </View>

      {/* transport */}
      <View style={styles.transport}>
        <Pressable onPress={player.toggleShuffle} hitSlop={14} accessibilityLabel="Shuffle">
          <Ionicons name="shuffle" size={22} color={player.shuffle ? palette.accent : palette.muted} />
        </Pressable>
        <Pressable onPress={player.previous} hitSlop={14} accessibilityLabel="Previous">
          <Ionicons name="play-skip-back" size={30} color={palette.text} />
        </Pressable>
        <Pressable onPress={player.toggle} style={styles.bigPlay} accessibilityLabel={player.isPlaying ? 'Pause' : 'Play'}>
          <Ionicons name={player.isPlaying ? 'pause' : 'play'} size={30} color={palette.onAccent} style={{ marginLeft: player.isPlaying ? 0 : 3 }} />
        </Pressable>
        <Pressable onPress={player.next} hitSlop={14} accessibilityLabel="Next">
          <Ionicons name="play-skip-forward" size={30} color={palette.text} />
        </Pressable>
        <Pressable onPress={player.cycleRepeat} hitSlop={14} accessibilityLabel="Repeat mode">
          <View>
            <Ionicons name="repeat" size={22} color={player.repeatMode === 'off' ? palette.muted : palette.accent} />
            {player.repeatMode === 'one' && <Text style={styles.repeatBadge}>1</Text>}
          </View>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFill,
    zIndex: 100,
    elevation: 100,
    paddingHorizontal: 24,
    paddingTop: 18,
    paddingBottom: 30,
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
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  overline: {
    color: palette.gold,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 3.2,
  },
  artWrap: {
    alignItems: 'center',
    marginTop: 18,
    marginBottom: 22,
  },
  artHalo: {
    padding: 1.5,
    borderRadius: 25.5,
    borderWidth: 1,
    borderColor: 'rgba(216, 181, 107, 0.45)', // gold rim
    backgroundColor: 'rgba(216,181,107,0.08)',
    shadowColor: '#3FD6A4',
    shadowOpacity: 0.35,
    shadowRadius: 40,
    elevation: 12,
  },
  title: {
    color: palette.text,
    fontSize: 22,
    fontWeight: '700',
    textAlign: 'center',
    fontFamily: serif,
  },
  artist: {
    color: palette.muted,
    fontSize: 14,
    textAlign: 'center',
    marginTop: 6,
  },
  seekTouch: {
    height: 26,
    justifyContent: 'center',
    marginTop: 22,
  },
  seekTrack: {
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(237, 232, 218, 0.12)',
    overflow: 'hidden',
  },
  seekFill: {
    height: 4,
    backgroundColor: palette.accent,
  },
  times: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 4,
  },
  timeText: {
    color: palette.tertiary,
    fontSize: 11,
  },
  transport: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 'auto',
    paddingHorizontal: 8,
  },
  bigPlay: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: palette.accent,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#3FD6A4',
    shadowOpacity: 0.4,
    shadowRadius: 18,
    elevation: 10,
  },
  repeatBadge: {
    position: 'absolute',
    right: -6,
    top: -6,
    color: palette.accent,
    fontSize: 10,
    fontWeight: '800',
  },
});
