/**
 * Player tab — your local library. Desktop canvas idiom: meta bar with
 * overline + title, desktop search field, accent chips, track rows with
 * current-row soft fill. Scans device audio via expo-media-library.
 */
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Linking,
  Platform,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as MediaLibrary from 'expo-media-library/legacy';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { parseFileName } from '../theme';
import { useFavorites } from '../favorites';
import { importAudioFiles, importAudioFolder, clearImported, loadImportedTracks } from '../imports';
import { loadDownloadedTracks, onDownloadsChanged } from '../downloads';
import { useTheme } from '../theme/ThemeContext';
import { usePlayer, type PlayerTrack } from '../player/PlayerContext';
import { TrackRow } from '../components/TrackRow';
import { InsightsModal } from '../components/InsightsModal';
import { Chip, GhostButton, IconBtn, PrimaryButton, SearchField, SectionHeader } from '../components/ui';
import { Surface } from '../components/Surface';

export function PlayerScreen() {
  const t = useTheme();
  const player = usePlayer();
  const [tracks, setTracks] = useState<PlayerTrack[]>([]);
  const [artistOf, setArtistOf] = useState<Record<string, string>>({});
  const [sortMode, setSortMode] = useState<'title' | 'artist' | 'length'>('title');
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const { favoriteIds, toggleFavorite } = useFavorites();
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [permission, setPermission] = useState<'unknown' | 'granted' | 'denied'>('unknown');
  const [canAskAgain, setCanAskAgain] = useState(true);
  const [insightsOpen, setInsightsOpen] = useState(false);
  const [importedTracks, setImportedTracks] = useState<PlayerTrack[]>([]);
  const [importing, setImporting] = useState(false);
  const [downloadedTracks, setDownloadedTracks] = useState<PlayerTrack[]>([]);

  const styles = useMemo(() => createStyles(t), [t]);

  useEffect(() => {
    AsyncStorage.getItem('fl.sort').then((v) => {
      if (v === 'artist' || v === 'length' || v === 'title') setSortMode(v);
    });
  }, []);

  const loadLibrary = useCallback(async () => {
    setLoading(true);
    try {
      if (Platform.OS === 'web') {
        const previewSamples: PlayerTrack[] = [
          {
            id: 'preview-1',
            title: '04 Assubhu Bada',
            artist: "Al-Mu'allim Ensemble",
            durationMs: 215000,
            source: { type: 'local', uri: '' },
            seed: 'preview-1|04 Assubhu Bada',
          },
          {
            id: 'preview-2',
            title: 'Ya Nabi Salam Alayka',
            artist: 'Maher & Voices',
            durationMs: 268000,
            source: { type: 'local', uri: '' },
            seed: 'preview-2|Ya Nabi Salam Alayka',
          },
          {
            id: 'preview-3',
            title: "Tala' al-Badru 'Alayna",
            artist: 'Madinah Chorus',
            durationMs: 194000,
            source: { type: 'local', uri: '' },
            seed: "preview-3|Tala' al-Badru 'Alayna",
          },
          {
            id: 'preview-4',
            title: 'Hasbi Rabbi Jallallah',
            artist: 'Sami Al-Harbi',
            durationMs: 242000,
            source: { type: 'local', uri: '' },
            seed: 'preview-4|Hasbi Rabbi Jallallah',
          },
          {
            id: 'preview-5',
            title: 'Qamarun Sidnan-Nabi',
            artist: 'Mustafa Al-Azhari',
            durationMs: 229000,
            source: { type: 'local', uri: '' },
            seed: 'preview-5|Qamarun Sidnan-Nabi',
          },
          {
            id: 'preview-6',
            title: 'Rahman Ya Rahman',
            artist: 'Mishary Al-Afasy',
            durationMs: 256000,
            source: { type: 'local', uri: '' },
            seed: 'preview-6|Rahman Ya Rahman',
          },
        ];
        setPermission('granted');
        setTracks(previewSamples);
        setArtistOf(Object.fromEntries(previewSamples.map((t2) => [t2.id, t2.artist])));
        return;
      }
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
    loadImportedTracks().then(setImportedTracks).catch(() => setImportedTracks([]));
    loadDownloadedTracks().then(setDownloadedTracks).catch(() => setDownloadedTracks([]));
    const unsubscribe = onDownloadsChanged(() => {
      loadDownloadedTracks().then(setDownloadedTracks).catch(() => {});
    });
    return unsubscribe;
  }, [loadLibrary]);

  const handleImport = useCallback(async () => {
    setImporting(true);
    try {
      const result = await importAudioFiles();
      if (!result) return; // cancelled
      if (result.added === 0) {
        Alert.alert('Nothing imported', 'Those files could not be read. Try different audio files.');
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
      if (!result) return; // cancelled
      if (result.found === 0) {
        Alert.alert('No audio found', 'That folder (and its sub-folders) contains no audio files.');
        return;
      }
      setImportedTracks(result.tracks);
      if (result.added < result.found) {
        Alert.alert(
          'Folder imported partially',
          `Imported ${result.added} of ${result.found} audio files${result.skipped ? ` · ${result.skipped} non-audio files skipped` : ''}. Some files could not be read.`,
        );
      }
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
    () => [...tracks, ...importedTracks, ...downloadedTracks],
    [tracks, importedTracks, downloadedTracks],
  );

  const visibleTracks = useMemo(() => {
    let list = allTracks;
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
  }, [allTracks, favoritesOnly, favoriteIds, query, sortMode]);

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

  const handleToggleFavorite = useCallback(
    (id: string) => {
      void toggleFavorite(id);
    },
    [toggleFavorite],
  );

  return (
    <SafeAreaView style={styles.root} edges={['top']}>
      {/* canvas meta bar */}
      <SectionHeader
        overline="LIBRARY"
        title="Your Nasheeds"
        action={
          <View style={styles.headerActions}>
            <IconBtn name="document-attach-outline" onPress={handleImport} accessibilityLabel="Pick audio files to import" />
            <IconBtn name="folder-open-outline" onPress={handleImportFolder} accessibilityLabel="Pick a folder to import audio from" />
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
          {loading
            ? 'Scanning your device…'
            : `${allTracks.length} tracks${importedTracks.length ? ` · ${importedTracks.length} imported` : ''}${downloadedTracks.length ? ` · ${downloadedTracks.length} offline` : ''}`}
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
        {importedTracks.length > 0 && (
          <>
            <View style={{ width: 8 }} />
            <Chip
              label={`Imported ${importedTracks.length}`}
              onPress={handleClearImported}
              icon="trash-outline"
            />
          </>
        )}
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
                : 'Pick audio files or a whole folder below — or copy files into your Music folder and rescan.'}
            </Text>
            <Text style={styles.importDivider}>ADD YOUR OWN</Text>
            <PrimaryButton label={importing ? 'Importing…' : 'Pick audio files…'} icon="document-attach-outline" onPress={handleImport} disabled={importing} style={{ marginTop: 8, alignSelf: 'stretch' }} />
            <PrimaryButton label={importing ? 'Importing…' : 'Pick a folder…'} icon="folder-open-outline" onPress={handleImportFolder} disabled={importing} style={{ marginTop: 8, alignSelf: 'stretch' }} />
            <Text style={styles.importHint}>Files and folders you add are copied into the app so they keep playing after a rescan. Drag and drop is not supported by Android — these pickers are the way in.</Text>
            <GhostButton label="Rescan device Music folder" onPress={loadLibrary} style={{ marginTop: 10, alignSelf: 'stretch' }} />
          </Surface>
        </View>
      ) : (
        <FlatList
          data={visibleTracks}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          removeClippedSubviews
          initialNumToRender={10}
          maxToRenderPerBatch={10}
          windowSize={7}
          updateCellsBatchingPeriod={50}
          getItemLayout={(_, index) => ({ length: 64, offset: 64 * index, index })}
          renderItem={({ item, index }) => (
            <TrackRow
              track={item}
              subtitle={`${artistOf[item.id] ?? item.artist}${item.id.startsWith('imp-') ? ' • Imported' : item.id.startsWith('dl:') ? ' • Offline' : ' • Nasheeds'}`}
              isCurrent={player.currentTrack?.id === item.id}
              isFavorite={favoriteIds.has(item.id)}
              index={index}
              onPressIndex={handlePlay}
              onToggleFavoriteId={handleToggleFavorite}
            />
          )}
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
    headerActions: {
      flexDirection: 'row',
      gap: 4,
    },
    searchRow: {
      paddingHorizontal: 16,
      paddingBottom: 4,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
    },
    sectionRow: {
      flexDirection: 'row',
      alignItems: 'center',
      flexWrap: 'wrap',
      rowGap: 6,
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
    importDivider: {
      color: t.text3,
      fontSize: 8.5,
      fontFamily: t.fonts.uiBold,
      letterSpacing: 1.6,
      marginTop: 16,
    },
    importHint: {
      color: t.text3,
      fontSize: 10,
      fontFamily: t.fonts.uiMedium,
      textAlign: 'center',
      lineHeight: 14,
      marginTop: 10,
      paddingHorizontal: 6,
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
