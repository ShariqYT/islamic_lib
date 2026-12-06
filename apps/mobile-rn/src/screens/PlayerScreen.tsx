/**
 * Player tab — your local library. Desktop canvas idiom: meta bar with
 * overline + title, desktop search field, accent chips, track rows with
 * current-row soft fill. Scans device audio via expo-media-library.
 */
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Linking,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as MediaLibrary from 'expo-media-library/legacy';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { parseFileName } from '../theme';
import { useTheme } from '../theme/ThemeContext';
import { usePlayer, type PlayerTrack } from '../player/PlayerContext';
import { TrackRow } from '../components/TrackRow';
import { InsightsModal } from '../components/InsightsModal';
import { Chip, IconBtn, PrimaryButton, SearchField, SectionHeader } from '../components/ui';
import { Surface } from '../components/Surface';

const FAVORITES_KEY = 'fl.favorites';

export function PlayerScreen() {
  const t = useTheme();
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

  const styles = useMemo(() => createStyles(t), [t]);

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
      setArtistOf(Object.fromEntries(assets.map((t2) => [t2.id, t2.artist])));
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
    if (favoritesOnly) list = list.filter((tr) => favoriteIds.has(tr.id));
    const q = query.trim().toLowerCase();
    if (q) {
      list = list.filter(
        (tr) => tr.title.toLowerCase().includes(q) || tr.artist.toLowerCase().includes(q),
      );
    }
    const sorted = [...list];
    if (sortMode === 'title') sorted.sort((a, b) => a.title.localeCompare(b.title));
    else if (sortMode === 'artist')
      sorted.sort((a, b) => a.artist.localeCompare(b.artist) || a.title.localeCompare(b.title));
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
      {/* canvas meta bar */}
      <SectionHeader
        overline="LIBRARY"
        title="Your Nasheeds"
        action={
          <View style={styles.headerActions}>
            <IconBtn name="stats-chart" onPress={() => setInsightsOpen(true)} accessibilityLabel="Listening insights" />
            <IconBtn name="refresh" onPress={loadLibrary} accessibilityLabel="Rescan library" />
          </View>
        }
      />

      <View style={styles.searchRow}>
        <View style={{ flex: 1 }}>
          <SearchField
            value={query}
            onChangeText={setQuery}
            placeholder="Search title, artist…"
          />
        </View>
      </View>

      {/* section toolbar */}
      <View style={styles.sectionRow}>
        <Text style={styles.sectionCount} numberOfLines={1}>
          {loading ? 'Scanning your device…' : `${tracks.length} tracks on this device`}
        </Text>
        <Chip
          label={`Sort: ${sortMode === 'title' ? 'Title' : sortMode === 'artist' ? 'Artist' : 'Length'}`}
          onPress={cycleSort}
          icon="swap-vertical"
        />
        <View style={{ width: 8 }} />
        <Chip
          label="Favorites"
          active={favoritesOnly}
          onPress={() => setFavoritesOnly((v) => !v)}
          icon="star"
        />
      </View>

      {/* content */}
      {loading ? (
        <ActivityIndicator color={t.accent} style={{ marginTop: 40 }} />
      ) : permission === 'denied' ? (
        <View style={styles.emptyWrap}>
          <Surface radius={18} style={styles.emptyCard}>
            <View style={styles.emptyArt}>
              <Ionicons name="musical-notes-outline" size={30} color={t.accent} />
            </View>
            <Text style={styles.emptyTitle}>No access to audio</Text>
            <Text style={styles.emptyDesc}>
              {canAskAgain
                ? 'IslamicLib needs media permission to scan the nashheeds on your phone.'
                : 'Audio access was permanently denied. Enable it in Android settings → Apps → IslamicLib Player → Permissions → Music and audio.'}
            </Text>
            <PrimaryButton
              label={canAskAgain ? 'Grant access' : 'Open settings'}
              icon={canAskAgain ? 'checkmark-circle' : 'settings-outline'}
              onPress={() => (canAskAgain ? loadLibrary() : Linking.openSettings())}
              style={{ marginTop: 14, alignSelf: 'stretch' }}
            />
          </Surface>
        </View>
      ) : visibleTracks.length === 0 ? (
        <View style={styles.emptyWrap}>
          <Surface radius={18} style={styles.emptyCard}>
            <View style={styles.emptyArt}>
              <Ionicons name="musical-notes-outline" size={30} color={t.accent} />
            </View>
            <Text style={styles.emptyTitle}>{favoritesOnly ? 'No favorites yet' : 'No recordings found'}</Text>
            <Text style={styles.emptyDesc}>
              {favoritesOnly
                ? 'Tap the star on any track to collect it here.'
                : 'Copy audio files into your device Music folder, then rescan.'}
            </Text>
            <PrimaryButton label="Rescan" icon="refresh" onPress={loadLibrary} style={{ marginTop: 14, alignSelf: 'stretch' }} />
          </Surface>
        </View>
      ) : (
        <FlatList
          data={visibleTracks}
          keyExtractor={(item) => item.id}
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

const createStyles = (t: ReturnType<typeof useTheme>) =>
  StyleSheet.create({
    root: {
      flex: 1,
      backgroundColor: 'transparent',
    },
    headerActions: {
      flexDirection: 'row',
      gap: 4,
    },
    searchRow: {
      paddingHorizontal: 16,
      paddingBottom: 4,
    },
    sectionRow: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 16,
      paddingTop: 6,
      paddingBottom: 4,
    },
    sectionCount: {
      flex: 1,
      color: t.text3,
      fontSize: 11,
      fontFamily: t.fonts.uiMedium,
      letterSpacing: 0.2,
    },
    listContent: {
      paddingHorizontal: 8,
      paddingTop: 2,
      paddingBottom: 14,
    },
    emptyWrap: {
      paddingHorizontal: 18,
      paddingTop: 36,
    },
    emptyCard: {
      padding: 22,
      alignItems: 'center',
    },
    emptyArt: {
      width: 64,
      height: 64,
      borderRadius: 32,
      backgroundColor: t.accentSoft12,
      borderWidth: 1,
      borderColor: t.accentSoft20,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: 14,
    },
    emptyTitle: {
      color: t.text,
      fontSize: 17,
      fontFamily: t.fonts.uiBold,
      letterSpacing: -0.3,
    },
    emptyDesc: {
      color: t.text2,
      fontSize: 12.5,
      lineHeight: 18.5,
      textAlign: 'center',
      marginTop: 6,
      maxWidth: 280,
    },
  });
