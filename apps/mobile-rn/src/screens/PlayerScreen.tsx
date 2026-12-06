/**
 * Player tab — your local library. Scans device audio via expo-media-library,
 * deterministic artwork, search / sort / favorites, flat Spotify-style rows.
 */
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Linking,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as MediaLibrary from 'expo-media-library/legacy';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { palette, serif, parseFileName } from '../theme';
import { usePlayer, type PlayerTrack } from '../player/PlayerContext';
import { TrackRow } from '../components/TrackRow';
import { InsightsModal } from '../components/InsightsModal';

const FAVORITES_KEY = 'fl.favorites';

export function PlayerScreen() {
  const player = usePlayer();
  const [tracks, setTracks] = useState<PlayerTrack[]>([]);
  const [artistOf, setArtistOf] = useState<Record<string, string>>({});
  const [sortMode, setSortMode] = useState<'title' | 'artist' | 'length'>('title');
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [favoriteIds, setFavoriteIds] = useState<Set<string>>(new Set());
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [permission, setPermission] = useState<'unknown' | 'granted' | 'denied'>('unknown');
  const [canAskAgain, setCanAskAgain] = useState(true);
  const [insightsOpen, setInsightsOpen] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem(FAVORITES_KEY).then((raw) => {
      try {
        setFavoriteIds(new Set(JSON.parse(raw ?? '[]')));
      } catch {
        setFavoriteIds(new Set());
      }
    });
    AsyncStorage.getItem('fl.sort').then((v) => {
      if (v === 'artist' || v === 'length' || v === 'title') setSortMode(v);
    });
  }, []);

  const loadLibrary = useCallback(async () => {
    setLoading(true);
    try {
      const perm = await MediaLibrary.getPermissionsAsync();
      let status = perm.status;
      let canAskAgain = (perm as { canAskAgain?: boolean }).canAskAgain ?? true;
      if (status !== 'granted') {
        const req = await MediaLibrary.requestPermissionsAsync();
        status = req.status;
        canAskAgain = (req as { canAskAgain?: boolean }).canAskAgain ?? true;
      }
      setCanAskAgain(canAskAgain);
      if (status !== 'granted') {
        setPermission('denied');
        setTracks([]);
        return;
      }
      setPermission('granted');
      const page = await MediaLibrary.getAssetsAsync({
        mediaType: MediaLibrary.MediaType.audio,
        first: 500,
        sortBy: [['creationTime', false]],
      });
      const assets = await Promise.all(
        page.assets.map(async (asset) => {
          let uri = asset.uri;
          try {
            const info = await MediaLibrary.getAssetInfoAsync(asset.id);
            uri = (info as any).localUri ?? info.uri ?? asset.uri;
          } catch {
            /* fall back to the asset uri */
          }
          const { artist, title } = parseFileName(asset.filename ?? asset.id);
          return {
            id: asset.id,
            title,
            artist,
            durationMs: Math.round((asset.duration ?? 0) * 1000),
            source: { type: 'local' as const, uri },
            seed: `${asset.id}|${title}`,
          };
        }),
      );
      setTracks(assets);
      setArtistOf(Object.fromEntries(assets.map((t) => [t.id, t.artist])));
    } catch (e) {
      console.warn('[IslamicLib] library scan failed', e);
      setPermission('denied');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadLibrary();
  }, [loadLibrary]);

  const toggleFavorite = useCallback((id: string) => {
    setFavoriteIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      AsyncStorage.setItem(FAVORITES_KEY, JSON.stringify([...next])).catch(() => {});
      return next;
    });
  }, []);

  const visibleTracks = useMemo(() => {
    let list = tracks;
    if (favoritesOnly) list = list.filter((t) => favoriteIds.has(t.id));
    const q = query.trim().toLowerCase();
    if (q) {
      list = list.filter(
        (t) => t.title.toLowerCase().includes(q) || t.artist.toLowerCase().includes(q),
      );
    }
    const sorted = [...list];
    if (sortMode === 'title') sorted.sort((a, b) => a.title.localeCompare(b.title));
    else if (sortMode === 'artist') sorted.sort((a, b) => a.artist.localeCompare(b.artist) || a.title.localeCompare(b.title));
    else sorted.sort((a, b) => b.durationMs - a.durationMs);
    return sorted;
  }, [tracks, favoritesOnly, favoriteIds, query, sortMode]);

  const cycleSort = useCallback(() => {
    setSortMode((m) => {
      const next = m === 'title' ? 'artist' : m === 'artist' ? 'length' : 'title';
      AsyncStorage.setItem('fl.sort', next).catch(() => {});
      return next;
    });
  }, []);

  const handlePlay = useCallback(
    (index: number) => {
      player.playQueue(visibleTracks, index);
    },
    [player, visibleTracks],
  );

  return (
    <SafeAreaView style={styles.root} edges={['top']}>
      {/* header */}
      <View style={styles.header}>
        <View style={styles.brandRow}>
          <View style={styles.logoTile}>
            <Ionicons name="moon" size={20} color={palette.gold} />
          </View>
          <View style={styles.wordmark}>
            <Text style={styles.appName} numberOfLines={1}>IslamicLib</Text>
            <Text style={styles.overline}>P L A Y E R</Text>
          </View>
          <Pressable style={styles.ghost} onPress={() => setInsightsOpen(true)} hitSlop={10} accessibilityLabel="Insights">
            <Ionicons name="stats-chart" size={21} color={palette.muted} />
          </Pressable>
        </View>

        <View style={styles.searchRow}>
          <View style={styles.searchPill}>
            <Ionicons name="search" size={18} color={palette.accent} />
            <TextInput
              style={styles.searchInput}
              placeholder="Search title, artist, album…"
              placeholderTextColor={palette.tertiary}
              value={query}
              onChangeText={setQuery}
              returnKeyType="search"
              autoCorrect={false}
              clearButtonMode="never"
            />
            {query.length > 0 && (
              <Pressable onPress={() => setQuery('')} hitSlop={10}>
                <Ionicons name="close-circle" size={18} color={palette.muted} />
              </Pressable>
            )}
          </View>
          <Pressable style={styles.iconButton} onPress={loadLibrary} hitSlop={8} accessibilityLabel="Rescan library">
            <Ionicons name="refresh" size={20} color={palette.muted} />
          </Pressable>
        </View>
      </View>

      <View style={styles.divider} />

      {/* section header */}
      <View style={styles.sectionRow}>
        <View style={styles.sectionText}>
          <Text style={styles.sectionTitle}>Your Library</Text>
          <Text style={styles.sectionCount} numberOfLines={1}>
            {loading ? 'Scanning your device…' : `${tracks.length} tracks on this device`}
          </Text>
        </View>
        <Pressable style={styles.chip} onPress={cycleSort}>
          <Text style={styles.chipText}>Sort: {sortMode === 'title' ? 'Title' : sortMode === 'artist' ? 'Artist' : 'Length'}</Text>
        </Pressable>
        <Pressable style={[styles.chip, favoritesOnly && styles.chipActive]} onPress={() => setFavoritesOnly((v) => !v)}>
          <Ionicons name={favoritesOnly ? 'star' : 'star-outline'} size={13} color={favoritesOnly ? palette.onAccent : palette.text} />
          <Text style={[styles.chipText, favoritesOnly && styles.chipTextActive]}>Favorites</Text>
        </Pressable>
      </View>

      {/* content */}
      {loading ? (
        <ActivityIndicator color={palette.accent} style={{ marginTop: 40 }} />
      ) : permission === 'denied' ? (
        <View style={styles.empty}>
          <Ionicons name="musical-notes-outline" size={52} color={palette.tertiary} />
          <Text style={styles.emptyTitle}>No access to audio</Text>
          <Text style={styles.emptyDesc}>
            {canAskAgain
              ? 'IslamicLib needs media permission to scan the nashheeds on your phone.'
              : 'Audio access was permanently denied. Enable it in Android settings → Apps → IslamicLib Player → Permissions → Music and audio.'}
          </Text>
          <Pressable
            style={styles.goldPill}
            onPress={() => (canAskAgain ? loadLibrary() : Linking.openSettings())}
          >
            <Text style={styles.goldPillText}>{canAskAgain ? 'Grant access' : 'Open settings'}</Text>
          </Pressable>
        </View>
      ) : visibleTracks.length === 0 ? (
        <View style={styles.empty}>
          <Ionicons name="musical-notes-outline" size={52} color={palette.tertiary} />
          <Text style={styles.emptyTitle}>{favoritesOnly ? 'No favorites yet' : 'No recordings found'}</Text>
          <Text style={styles.emptyDesc}>
            {favoritesOnly
              ? 'Tap the star on any track to collect it here.'
              : 'Copy audio files into your device Music folder, then rescan.'}
          </Text>
          <Pressable style={styles.goldPill} onPress={loadLibrary}>
            <Text style={styles.goldPillText}>Rescan</Text>
          </Pressable>
        </View>
      ) : (
        <FlatList
          data={visibleTracks}
          keyExtractor={(t) => t.id}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          renderItem={({ item, index }) => (
            <TrackRow
              track={item}
              subtitle={`${artistOf[item.id] ?? item.artist} • Nasheeds`}
              isCurrent={player.currentTrack?.id === item.id}
              isFavorite={favoriteIds.has(item.id)}
              onPress={() => handlePlay(index)}
              onToggleFavorite={() => toggleFavorite(item.id)}
            />
          )}
        />
      )}

      <InsightsModal
        visible={insightsOpen}
        onClose={() => setInsightsOpen(false)}
        trackCount={tracks.length}
        favoriteCount={favoriteIds.size}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: palette.base,
  },
  header: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 12,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 48,
  },
  logoTile: {
    width: 38,
    height: 38,
    borderRadius: 11,
    backgroundColor: palette.surface2,
    borderWidth: 1,
    borderColor: palette.lineStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  wordmark: {
    flex: 1,
    minWidth: 0,
    marginLeft: 10,
  },
  appName: {
    color: palette.text,
    fontSize: 18,
    fontWeight: '700',
    fontFamily: serif,
  },
  overline: {
    color: palette.gold,
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 3.4,
    marginTop: 1,
  },
  ghost: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 10,
    gap: 8,
  },
  searchPill: {
    flex: 1,
    height: 46,
    borderRadius: 23,
    backgroundColor: '#141F1B',
    borderWidth: 1,
    borderColor: palette.lineStrong,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    gap: 10,
  },
  searchInput: {
    flex: 1,
    color: palette.text,
    fontSize: 14,
    paddingVertical: 0,
  },
  iconButton: {
    width: 46,
    height: 46,
    borderRadius: 23,
    alignItems: 'center',
    justifyContent: 'center',
  },
  divider: {
    height: 1,
    backgroundColor: palette.surface2,
  },
  sectionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 2,
  },
  sectionText: {
    flex: 1,
    minWidth: 0,
  },
  sectionTitle: {
    color: palette.text,
    fontSize: 19,
    fontWeight: '700',
    fontFamily: serif,
  },
  sectionCount: {
    color: palette.tertiary,
    fontSize: 11.5,
    marginTop: 2,
  },
  chip: {
    height: 34,
    borderRadius: 17,
    backgroundColor: palette.surface3,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 13,
    marginLeft: 6,
  },
  chipActive: {
    backgroundColor: palette.accent,
  },
  chipText: {
    color: palette.text,
    fontSize: 12,
    fontWeight: '600',
  },
  chipTextActive: {
    color: palette.onAccent,
  },
  listContent: {
    paddingHorizontal: 10,
    paddingTop: 6,
    paddingBottom: 12,
  },
  empty: {
    alignItems: 'center',
    paddingHorizontal: 32,
    paddingTop: 56,
    gap: 6,
  },
  emptyTitle: {
    color: palette.text,
    fontSize: 19,
    fontWeight: '700',
    fontFamily: serif,
    marginTop: 12,
  },
  emptyDesc: {
    color: palette.muted,
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 19,
  },
  goldPill: {
    marginTop: 14,
    backgroundColor: palette.gold,
    borderRadius: 23,
    paddingHorizontal: 26,
    paddingVertical: 11,
  },
  goldPillText: {
    color: '#1E1408',
    fontWeight: '700',
    fontSize: 13,
  },
});
