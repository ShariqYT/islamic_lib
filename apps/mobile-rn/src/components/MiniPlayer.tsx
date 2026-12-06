/**
 * Slim floating mini player — sits above the flush bottom bar on every
 * tab. Hairline seek track on the top edge (tap to seek), artwork,
 * title/artist, transport. Tap the card to expand Now Playing.
 */
import React from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { palette } from '../theme';
import { usePlayer } from '../player/PlayerContext';
import { Artwork } from './Artwork';

export function MiniPlayer() {
  const player = usePlayer();
  const [trackWidth, setTrackWidth] = React.useState(360);
  const track = player.currentTrack;
  if (!track) return null;

  const duration = player.durationSec > 0 ? player.durationSec : track.durationMs / 1000;
  const fraction = duration > 0 ? Math.min(1, Math.max(0, player.positionSec / duration)) : 0;

  return (
    <Pressable style={styles.card} onPress={() => player.setExpanded(true)} accessibilityLabel="Open now playing">
      {/* hairline progress */}
      <Pressable
        style={styles.seekTouch}
        onLayout={(e) => setTrackWidth(Math.max(1, e.nativeEvent.layout.width))}
        onPress={(e) => {
          const { locationX } = e.nativeEvent;
          if (duration > 0) player.seekTo((locationX / trackWidth) * duration);
        }}
      >
        <View style={styles.seekTrack}>
          <View style={[styles.seekFill, { width: `${fraction * 100}%` }]} />
        </View>
      </Pressable>

      <View style={styles.row}>
        <Artwork seed={track.seed} label={track.title} size={46} radius={10} />
        <View style={styles.meta}>
          <Text style={styles.title} numberOfLines={1}>
            {track.title}
          </Text>
          <Text style={styles.artist} numberOfLines={1}>
            {track.artist}
          </Text>
        </View>
        <Pressable onPress={player.previous} hitSlop={10} style={styles.control}>
          <Ionicons name="play-skip-back" size={20} color={palette.text} />
        </Pressable>
        <Pressable onPress={player.toggle} hitSlop={10} style={styles.playButton} accessibilityLabel={player.isPlaying ? 'Pause' : 'Play'}>
          <Ionicons name={player.isPlaying ? 'pause' : 'play'} size={20} color={palette.onAccent} style={{ marginLeft: player.isPlaying ? 0 : 2 }} />
        </Pressable>
        <Pressable onPress={player.next} hitSlop={10} style={styles.control}>
          <Ionicons name="play-skip-forward" size={20} color={palette.text} />
        </Pressable>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    marginHorizontal: 12,
    marginBottom: 8,
    height: 64,
    borderRadius: 16,
    backgroundColor: '#0E1B15',
    borderWidth: 1,
    borderColor: 'rgba(237, 232, 218, 0.12)',
    overflow: 'hidden',
    elevation: 6,
    shadowColor: '#000',
    shadowOpacity: 0.35,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
  },
  seekTouch: {
    height: 8,
    justifyContent: 'center',
  },
  seekTrack: {
    height: 2.5,
    backgroundColor: 'rgba(237, 232, 218, 0.10)',
    width: '100%',
  },
  seekFill: {
    height: 2.5,
    backgroundColor: palette.accent,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 9,
    paddingBottom: 7,
    gap: 10,
  },
  meta: {
    flex: 1,
    minWidth: 0,
  },
  title: {
    color: palette.text,
    fontSize: 13.5,
    fontWeight: '700',
  },
  artist: {
    color: palette.muted,
    fontSize: 11,
    marginTop: 2,
  },
  control: {
    padding: 6,
  },
  playButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: palette.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
