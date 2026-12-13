import { ScreenHeading } from '../components/ui';
/**
 * Screen 4 — Your Nasheeds (Library Tab) from IslamicLib Player UI Showcase:
 * - Header ("< Your Nasheeds" + Sleep Timer, Import, Multi-select, Insights, Settings)
 * - Search bar ("Search in your nasheeds...")
 * - Filter & Sort pills ("Recently Added / Title / Artist / Length", "Downloaded", "Favorites")
 * - Track removal & multi-select removal (Desktop parity)
 */
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  DeviceEventEmitter,
  FlatList,
  Linking,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNotchSafePadding } from '../theme/safeArea';
import * as MediaLibrary from 'expo-media-library/legacy';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { parseFileName } from '../theme';
import { useFavorites } from '../favorites';
import { importAudioFiles, importAudioFolder, clearImported, loadImportedTracks } from '../imports';
import { loadDownloadedTracks, onDownloadsChanged } from '../downloads';
import { useTheme } from '../theme/ThemeContext';
import { withAlpha } from '../theme/tokens';
import { usePlayer, type PlayerTrack } from '../player/PlayerContext';
import { TrackRow } from '../components/TrackRow';
import { InsightsModal } from '../components/InsightsModal';
import { HorizontalScrollRow } from '../components/HorizontalScrollRow';
import { Chip, GhostButton, IconBtn, PrimaryButton, SearchField } from '../components/ui';
import { Surface } from '../components/Surface';
import { LibraryCollections, type LibraryCollectionSection } from './LibraryCollections';
import { LocalLibraryGroups } from './LocalLibraryGroups';

const REMOVED_TRACKS_KEY = 'il.removed_tracks.v1';

export function PlayerScreen({
  onBackHome,
  onOpenSettings,
  onSignIn,
  onBrowse,
}: {
  onBackHome?: () => void;
  onOpenSettings?: () => void;
  onSignIn?: () => void;
  onBrowse?: () => void;
}) {
  const t = useTheme();
  const notch = useNotchSafePadding();
  const player = usePlayer();
  const [tracks, setTracks] = useState<PlayerTrack[]>([]);
  const [artistOf, setArtistOf] = useState<Record<string, string>>({});
  const [albumNames, setAlbumNames] = useState<Record<string, string>>({});
  const [sortMode, setSortMode] = useState<'recent' | 'title' | 'artist' | 'length'>('recent');
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [downloadedOnly, setDownloadedOnly] = useState(false);
  const { favoriteIds, toggleFavorite } = useFavorites();
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [permission, setPermission] = useState<'unknown' | 'granted' | 'denied'>('unknown');
  const [canAskAgain, setCanAskAgain] = useState(true);
  const [insightsOpen, setInsightsOpen] = useState(false);
  const [importedTracks, setImportedTracks] = useState<PlayerTrack[]>([]);
  const [importing, setImporting] = useState(false);
  const [downloadedTracks, setDownloadedTracks] = useState<PlayerTrack[]>([]);
  const [removedIds, setRemovedIds] = useState<Set<string>>(new Set());
  const [selectMode, setSelectMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [collection, setCollection] = useState<'device' | 'artists' | 'albums' | LibraryCollectionSection>('device');

  const styles = useMemo(() => createStyles(t), [t]);

  useEffect(() => {
    AsyncStorage.getItem('fl.sort').then((v) => {
      if (v === 'recent' || v === 'artist' || v === 'length' || v === 'title') setSortMode(v);
    });
    AsyncStorage.getItem(REMOVED_TRACKS_KEY)
      .then((raw) => {
        if (raw) {
          const parsed = JSON.parse(raw) as string[];
          if (Array.isArray(parsed)) setRemovedIds(new Set(parsed));
        }
      })
      .catch(() => {});
  }, []);

  const persistRemoved = useCallback((next: Set<string>) => {
    setRemovedIds(next);
    AsyncStorage.setItem(REMOVED_TRACKS_KEY, JSON.stringify([...next])).catch(() => {});
  }, []);

  const loadLibrary = useCallback(async () => {
    setLoading(true);
    try {
      if (Platform.OS === 'web') {
        setPermission('granted');
        setTracks([]);
        setArtistOf({});
        setAlbumNames({});
        return;
      }
      const perm = await MediaLibrary.getPermissionsAsync();
      let status = perm.status;
      let canAsk = (perm as { canAskAgain?: boolean }).canAskAgain ?? true;
      if (status !== 'granted') {
        const req = await MediaLibrary.requestPermissionsAsync();
        status = req.status;
        canAsk = (req as { canAskAgain?: boolean }).canAskAgain ?? true;
      }
      setCanAskAgain(canAsk);
      if (status !== 'granted') {
        setPermission('denied');
        setTracks([]);
        setAlbumNames({});
        return;
      }
      setPermission('granted');
      const page = await MediaLibrary.getAssetsAsync({
        mediaType: MediaLibrary.MediaType.audio,
        first: 500,
        sortBy: [['creationTime', false]],
      });
      const albums = await MediaLibrary.getAlbumsAsync({ includeSmartAlbums: false }).catch(() => []);
      const albumTitleById = new Map(albums.map((album) => [album.id, album.title]));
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
      setAlbumNames(Object.fromEntries(page.assets.flatMap((asset) => {
        const album = asset.albumId ? albumTitleById.get(asset.albumId) : undefined;
        return album ? [[asset.id, album]] : [];
      })));
    } catch (e) {
      console.warn('[IslamicLib] library scan failed', e);
      setPermission('denied');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadLibrary();
    loadImportedTracks().then(setImportedTracks).catch(() => setImportedTracks([]));
    loadDownloadedTracks().then(setDownloadedTracks).catch(() => setDownloadedTracks([]));
    const unsubscribe = onDownloadsChanged(() => {
      loadDownloadedTracks().then(setDownloadedTracks).catch(() => {});
    });
    const importsSubscription = DeviceEventEmitter.addListener('islamiclib-imports-changed', () => {
      loadImportedTracks().then(setImportedTracks).catch(() => {});
    });
    return () => { unsubscribe(); importsSubscription.remove(); };
  }, [loadLibrary]);

  const handleImport = useCallback(async () => {
    setImporting(true);
    try {
      const result = await importAudioFiles();
      if (!result) return;
      if (result.added === 0) {
        Alert.alert('Nothing new imported', 'The selected files may already be imported or could not be read.');
        return;
      }
      setImportedTracks(result.tracks);
    } catch (e) {
      console.warn('[IslamicLib] import failed', e);
      Alert.alert('Import failed', 'The selected audio files could not be imported.');
    } finally {
      setImporting(false);
    }
  }, []);

  const handleImportFolder = useCallback(async () => {
    setImporting(true);
    try {
      const result = await importAudioFolder();
      if (!result) return;
      if (result.found === 0) {
        Alert.alert('No audio found', 'That folder (and its sub-folders) contains no audio files.');
        return;
      }
      setImportedTracks(result.tracks);
    } catch (e) {
      console.warn('[IslamicLib] folder import failed', e);
      Alert.alert('Import failed', 'That folder could not be imported.');
    } finally {
      setImporting(false);
    }
  }, []);

  const handleClearImported = useCallback(() => {
    Alert.alert(
      'Remove imported files?',
      'This deletes the copies this app keeps. Your original files are untouched.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Remove',
          style: 'destructive',
          onPress: () => {
            clearImported()
              .then(() => setImportedTracks([]))
              .catch(() => {});
          },
        },
      ],
    );
  }, []);

  const allTracks = useMemo(
    () =>
      [...tracks, ...importedTracks, ...downloadedTracks].filter(
        (tr) => !removedIds.has(tr.id),
      ),
    [tracks, importedTracks, downloadedTracks, removedIds],
  );

  const visibleTracks = useMemo(() => {
    let list = allTracks;
    if (favoritesOnly) list = list.filter((tr) => favoriteIds.has(tr.id));
    if (downloadedOnly) {
      list = list.filter((tr) => tr.id.startsWith('dl:') || tr.id.startsWith('imp-'));
    }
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
    else if (sortMode === 'length') sorted.sort((a, b) => b.durationMs - a.durationMs);
    return sorted;
  }, [allTracks, favoritesOnly, downloadedOnly, favoriteIds, query, sortMode]);

  const cycleSort = useCallback(() => {
    setSortMode((m) => {
      const next =
        m === 'recent'
          ? 'title'
          : m === 'title'
            ? 'artist'
            : m === 'artist'
              ? 'length'
              : 'recent';
      AsyncStorage.setItem('fl.sort', next).catch(() => {});
      return next;
    });
  }, []);

  const handlePlay = useCallback(
    (index: number) => {
      const track = visibleTracks[index];
      if (track) player.playTrack(track);
    },
    [player, visibleTracks],
  );

  const handleToggleFavorite = useCallback(
    (id: string) => {
      void toggleFavorite(id);
    },
    [toggleFavorite],
  );

  const toggleSelectId = useCallback((id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const removeSingleTrack = useCallback(
    (track: PlayerTrack) => {
      const next = new Set(removedIds);
      next.add(track.id);
      persistRemoved(next);
    },
    [removedIds, persistRemoved],
  );

  const removeSelectedTracks = useCallback(() => {
    if (selectedIds.size === 0) return;
    const next = new Set(removedIds);
    selectedIds.forEach((id) => next.add(id));
    persistRemoved(next);
    setSelectedIds(new Set());
    setSelectMode(false);
  }, [selectedIds, removedIds, persistRemoved]);

  const handleLongPressTrack = useCallback(
    (track: PlayerTrack, _index: number) => {
      Alert.alert(track.title, track.artist, [
        { text: 'Play Now', onPress: () => player.playTrack(track) },
        { text: 'Add to Queue', onPress: () => player.addToQueue(track) },
        {
          text: 'Select Multiple',
          onPress: () => {
            setSelectMode(true);
            setSelectedIds(new Set([track.id]));
          },
        },
        {
          text: 'Remove from Library',
          style: 'destructive',
          onPress: () => removeSingleTrack(track),
        },
        { text: 'Cancel', style: 'cancel' },
      ]);
    },
    [player, removeSingleTrack],
  );

  const sortLabel =
    sortMode === 'recent'
      ? 'Recently Added'
      : sortMode === 'title'
        ? 'Title'
        : sortMode === 'artist'
          ? 'Artist'
          : 'Length';

  return (
    <SafeAreaView
      style={[ styles.root, { paddingTop: notch.top } ]}
      edges={['left', 'right']}
    >
      {/* Screen 4 Top Bar: "< Your Nasheeds" + Action Icons */}
      <View style={styles.topHeader}>
        <View style={styles.titleRow}>
          {onBackHome && (
            <Pressable onPress={onBackHome} hitSlop={8} style={styles.backBtn}>
              <Ionicons name="chevron-back" size={20} color={t.text} />
            </Pressable>
          )}
          <ScreenHeading eyebrow="Your collection" title="Library" />
        </View>

        <View style={styles.headerActions}>
          <IconBtn
            name="timer-outline"
            onPress={player.cycleSleepTimer}
            accessibilityLabel="Sleep timer"
          />
          <IconBtn
            name="folder-open-outline"
            onPress={handleImportFolder}
            accessibilityLabel="Pick a folder to import audio from"
          />
          <IconBtn
            name="stats-chart"
            onPress={() => setInsightsOpen(true)}
            accessibilityLabel="Listening insights"
          />
          {onOpenSettings && (
            <IconBtn
              name="settings-outline"
              onPress={onOpenSettings}
              accessibilityLabel="Settings"
            />
          )}
        </View>
      </View>

      <HorizontalScrollRow contentContainerStyle={{ paddingHorizontal: 14, paddingVertical: 7, gap: 7 }}>
        {([
          { id: 'device', label: 'On device', icon: 'phone-portrait-outline' },
          { id: 'artists', label: 'Artists', icon: 'people-outline' },
          { id: 'albums', label: 'Albums', icon: 'albums-outline' },
          { id: 'downloads', label: 'Downloads', icon: 'cloud-download-outline' },
          { id: 'favorites', label: 'Favorites', icon: 'heart-outline' },
          { id: 'playlists', label: 'Playlists', icon: 'list-outline' },
          { id: 'history', label: 'History', icon: 'time-outline' },
        ] as const).map((item) => {
          const active = collection === item.id;
          return (
            <Pressable
              key={item.id}
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
              onPress={() => { setCollection(item.id); setSelectMode(false); setSelectedIds(new Set()); }}
              style={({ pressed }) => [{
                minHeight: 36,
                paddingHorizontal: 12,
                borderRadius: 13,
                borderWidth: 1,
                borderColor: active ? t.accent : t.line,
                backgroundColor: active ? t.accent : t.surface,
                flexDirection: 'row',
                alignItems: 'center',
                gap: 6,
              }, pressed && { opacity: 0.8 }]}
            >
              <Ionicons name={item.icon} size={14} color={active ? t.onAccent : t.text2} />
              <Text style={{ color: active ? t.onAccent : t.text2, fontFamily: active ? t.fonts.uiBold : t.fonts.uiMedium, fontSize: 11.5 }}>{item.label}</Text>
            </Pressable>
          );
        })}
      </HorizontalScrollRow>

      {collection === 'device' ? <>
      {/* Search in your nasheeds... */}
      <View style={styles.searchRow}>
        <View style={{ flex: 1 }}>
          <SearchField
            value={query}
            onChangeText={setQuery}
            placeholder="Search in your nasheeds..."
          />
        </View>
      </View>

      {/* Filter & Sort Pills (Screen 4) */}
      <View style={styles.sectionRow}>
        <Chip label="Play all" onPress={() => player.playQueue(visibleTracks, 0)} icon="play" />
        <Chip label={sortLabel} onPress={cycleSort} icon="swap-vertical" />
        <Chip
          label="Downloaded"
          active={downloadedOnly}
          onPress={() => setDownloadedOnly((v) => !v)}
          icon="checkmark-circle-outline"
        />
        <Chip
          label="Favorites"
          active={favoritesOnly}
          onPress={() => setFavoritesOnly((v) => !v)}
          icon="star"
        />
        <Chip
          label={selectMode ? 'Done' : 'Select'}
          active={selectMode}
          onPress={() => {
            setSelectMode((v) => !v);
            setSelectedIds(new Set());
          }}
          icon="checkbox-outline"
        />
        {removedIds.size > 0 && (
          <Chip
            label={`Restore (${removedIds.size})`}
            onPress={() => persistRemoved(new Set())}
            icon="refresh"
          />
        )}
        {importedTracks.length > 0 && (
          <Chip
            label={`Imported ${importedTracks.length}`}
            onPress={handleClearImported}
            icon="trash-outline"
          />
        )}
      </View>

      {/* Multi-Select Bulk Action Bar */}
      {selectMode && (
        <View
          style={[
            styles.selectionBar,
            { backgroundColor: t.surface2, borderColor: withAlpha(t.accent, 0.45) },
          ]}
        >
          <Text style={[styles.selectionCount, { color: t.text, fontFamily: t.fonts.uiSemiBold }]}>
            {selectedIds.size} selected
          </Text>
          <View style={styles.selectionActions}>
            <Pressable
              disabled={selectedIds.size === 0}
              accessibilityRole="button"
              accessibilityLabel="Play selected recordings"
              onPress={() => {
                const selected = [...new Map([...visibleTracks, ...allTracks]
                  .filter(track => selectedIds.has(track.id)).map(track => [track.id, track])).values()];
                if (selected.length) player.playQueue(selected, 0);
              }}
              style={[styles.selBtn, { borderColor: t.lineStrong, opacity: selectedIds.size ? 1 : 0.45 }]}
            ><Ionicons name="play" size={13} color={t.accent} /><Text style={{ color: t.text, fontSize: 11.5, fontFamily: t.fonts.uiSemiBold }}>Play</Text></Pressable>
            <Pressable
              onPress={() => {
                if (selectedIds.size === visibleTracks.length) {
                  setSelectedIds(new Set());
                } else {
                  setSelectedIds(new Set(visibleTracks.map((tr) => tr.id)));
                }
              }}
              style={[styles.selBtn, { borderColor: t.lineStrong }]}
            >
              <Text style={{ color: t.text2, fontSize: 11.5, fontFamily: t.fonts.uiMedium }}>
                {selectedIds.size === visibleTracks.length ? 'None' : 'Select All'}
              </Text>
            </Pressable>
            <Pressable
              onPress={removeSelectedTracks}
              disabled={selectedIds.size === 0}
              style={[
                styles.selBtn,
                {
                  backgroundColor: withAlpha(t.danger, 0.16),
                  borderColor: withAlpha(t.danger, 0.4),
                  opacity: selectedIds.size === 0 ? 0.45 : 1,
                },
              ]}
            >
              <Ionicons name="trash-outline" size={13} color={t.danger} />
              <Text style={{ color: t.danger, fontSize: 11.5, fontFamily: t.fonts.uiSemiBold }}>
                Remove
              </Text>
            </Pressable>
          </View>
        </View>
      )}

      {/* Content */}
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
                ? 'IslamicLib needs media permission to scan the nasheeds on your phone.'
                : 'Audio access was permanently denied. Enable it in Android settings, under Apps, IslamicLib Player, Permissions, and Music and audio.'}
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
            <Text style={styles.emptyTitle}>
              {favoritesOnly ? 'No favorites yet' : 'No recordings found'}
            </Text>
            <Text style={styles.emptyDesc}>
              {favoritesOnly
                ? 'Tap the star on any track to collect it here.'
                : 'Pick audio files or a whole folder below — or copy files into your Music folder and rescan.'}
            </Text>
            <Text style={styles.importDivider}>ADD YOUR OWN</Text>
            <PrimaryButton
              label={importing ? 'Importing…' : 'Pick audio files…'}
              icon="document-attach-outline"
              onPress={handleImport}
              disabled={importing}
              style={{ marginTop: 8, alignSelf: 'stretch' }}
            />
            <PrimaryButton
              label={importing ? 'Importing…' : 'Pick a folder…'}
              icon="folder-open-outline"
              onPress={handleImportFolder}
              disabled={importing}
              style={{ marginTop: 8, alignSelf: 'stretch' }}
            />
            <GhostButton
              label="Rescan device Music folder"
              onPress={loadLibrary}
              style={{ marginTop: 10, alignSelf: 'stretch' }}
            />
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
              subtitle={`${artistOf[item.id] ?? item.artist}`}
              isCurrent={player.currentTrack?.id === item.id}
              isFavorite={favoriteIds.has(item.id)}
              selectable={selectMode}
              selected={selectedIds.has(item.id)}
              index={index}
              onPressIndex={handlePlay}
              onToggleFavoriteId={handleToggleFavorite}
              onToggleSelect={toggleSelectId}
              onLongPressTrack={handleLongPressTrack}
            />
          )}
        />
      )}
      </> : collection === 'artists' || collection === 'albums' ? (
        <LocalLibraryGroups kind={collection} tracks={allTracks} albumNames={albumNames} />
      ) : (
        <LibraryCollections
          section={collection}
          onSignIn={onSignIn ?? onOpenSettings ?? (() => {})}
          onBrowse={onBrowse ?? (() => {})}
        />
      )}

      <InsightsModal
        visible={insightsOpen}
        onClose={() => setInsightsOpen(false)}
        trackCount={allTracks.length}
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
    topHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: 16,
      paddingTop: 16,
      paddingBottom: 16,
    },
    titleRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
    },
    backBtn: {
      marginRight: 2,
    },
    screenTitle: {
      fontSize: 22,
      letterSpacing: -0.4,
    },
    headerActions: {
      flexDirection: 'row',
      gap: 4,
    },
    searchRow: {
      paddingHorizontal: 16,
      paddingBottom: 6,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
    },
    sectionRow: {
      flexDirection: 'row',
      alignItems: 'center',
      flexWrap: 'wrap',
      gap: 7,
      paddingHorizontal: 16,
      paddingTop: 4,
      paddingBottom: 8,
    },
    selectionBar: {
      marginHorizontal: 16,
      marginBottom: 8,
      paddingHorizontal: 12,
      paddingVertical: 8,
      borderRadius: 12,
      borderWidth: 1,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      flexWrap: 'wrap',
      gap: 8,
    },
    selectionCount: {
      fontSize: 12.5,
    },
    selectionActions: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      flexWrap: 'wrap',
    },
    selBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      paddingHorizontal: 10,
      paddingVertical: 5,
      borderRadius: 8,
      borderWidth: 1,
    },
    listContent: {
      paddingHorizontal: 10,
      paddingTop: 2,
      paddingBottom: 18,
    },
    emptyWrap: {
      paddingHorizontal: 18,
      paddingTop: 28,
    },
    emptyCard: {
      padding: 22,
      alignItems: 'center',
    },
    importDivider: {
      color: t.text3,
      fontSize: 8.5,
      fontFamily: t.fonts.uiBold,
      letterSpacing: 1.6,
      marginTop: 16,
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
