import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Alert, DeviceEventEmitter, FlatList, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useTheme } from '../theme/ThemeContext';
import { useSession } from '../auth/SessionContext';
import { usePlayer, type PlayerTrack } from '../player/PlayerContext';
import {
  createServerPlaylist,
  deleteServerPlaylist,
  getServerPlaylist,
  listListeningHistory,
  listServerFavorites,
  listServerPlaylists,
  removeTrackFromServerPlaylist,
  setFavorite,
  type AccountPlaylist,
  type AccountPlaylistSummary,
  type OnlineTrack,
} from '../api';
import { formatBytes, getDownloadedEntries, loadDownloadedTracks, onDownloadsChanged, removeDownload, type DownloadedEntry } from '../downloads';
import { useFavorites } from '../favorites';
import { TrackRow } from '../components/TrackRow';
import { PrimaryButton, SearchField } from '../components/ui';
import { Surface } from '../components/Surface';

export type LibraryCollectionSection = 'downloads' | 'favorites' | 'playlists' | 'history';

function toPlayerTrack(track: OnlineTrack): PlayerTrack {
  return {
    id: track.id,
    title: track.title,
    artist: track.artist,
    durationMs: Math.round(track.durationSeconds * 1000),
    source: { type: 'remote', slug: track.slug },
    seed: `${track.id}|${track.title}`,
    artworkUrl: track.artworkUrl,
    onlineId: track.id,
    onlineSlug: track.slug,
  };
}

export function LibraryCollections({
  section,
  onSignIn,
  onBrowse,
}: {
  section: LibraryCollectionSection;
  onSignIn: () => void;
  onBrowse: () => void;
}) {
  const t = useTheme();
  const styles = useMemo(() => createStyles(t), [t]);
  const session = useSession();
  const player = usePlayer();
  const { favoriteIds: localFavorites, toggleFavorite: toggleLocalFavorite } = useFavorites();
  const [favorites, setFavorites] = useState<PlayerTrack[]>([]);
  const [history, setHistory] = useState<PlayerTrack[]>([]);
  const [playlists, setPlaylists] = useState<AccountPlaylistSummary[]>([]);
  const [activePlaylist, setActivePlaylist] = useState<AccountPlaylist | null>(null);
  const [downloads, setDownloads] = useState<PlayerTrack[]>([]);
  const [downloadEntries, setDownloadEntries] = useState<DownloadedEntry[]>([]);
  const [serverFavoriteIds, setServerFavoriteIds] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [newTitle, setNewTitle] = useState('');
  const [query, setQuery] = useState('');

  const reload = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      if (section === 'downloads') {
        const [tracks, entries] = await Promise.all([loadDownloadedTracks(), getDownloadedEntries()]);
        setDownloads(tracks);
        setDownloadEntries(entries);
      } else {
        const [favoritePage, historyPage, playlistPage] = await Promise.all([
          listServerFavorites(1, 50),
          listListeningHistory(1, 50),
          listServerPlaylists(1, 50),
        ]);
        const nextFavorites = favoritePage.items.map((item) => toPlayerTrack(item.track));
        const nextHistory = historyPage.items.map((item) => toPlayerTrack(item.track));
        setFavorites(nextFavorites);
        setHistory(nextHistory);
        setServerFavoriteIds(new Set(nextFavorites.map((track) => track.id)));
        setPlaylists(playlistPage.items);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Your library could not be loaded.');
    } finally {
      setLoading(false);
    }
  }, [section]);

  useEffect(() => {
    if (section === 'downloads') {
      void reload();
      const unsubscribe = onDownloadsChanged(() => void reload());
      return unsubscribe;
    }
    if (session.status !== 'loading' && session.signedIn) {
      void reload();
      const subscription = DeviceEventEmitter.addListener('islamiclib-cloud-library-changed', () => void reload());
      return () => subscription.remove();
    }
    else if (session.status !== 'loading') {
      setFavorites([]);
      setHistory([]);
      setPlaylists([]);
      setActivePlaylist(null);
      setServerFavoriteIds(new Set());
      setLoading(false);
    }
  }, [reload, section, session.signedIn, session.status]);

  const playAll = useCallback((tracks: PlayerTrack[]) => {
    if (tracks.length) player.playQueue(tracks, 0);
  }, [player]);

  const toggleServerFavorite = useCallback(async (id: string) => {
    if (!session.signedIn) return onSignIn();
    const next = !serverFavoriteIds.has(id);
    setServerFavoriteIds((previous) => {
      const updated = new Set(previous);
      next ? updated.add(id) : updated.delete(id);
      return updated;
    });
    const ok = await setFavorite(id, next);
    if (!ok) {
      setServerFavoriteIds((previous) => {
        const updated = new Set(previous);
        next ? updated.delete(id) : updated.add(id);
        return updated;
      });
      Alert.alert('Could not update favorite', 'Check your connection and try again.');
      return;
    }
    if (section === 'favorites' && !next) setFavorites((previous) => previous.filter((track) => track.id !== id));
  }, [onSignIn, section, serverFavoriteIds, session.signedIn]);

  const openPlaylist = useCallback(async (playlistId: string) => {
    setBusy(true);
    setError(null);
    try {
      const playlist = await getServerPlaylist(playlistId);
      setActivePlaylist(playlist);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Playlist could not be opened.');
    } finally {
      setBusy(false);
    }
  }, []);

  const createPlaylist = useCallback(async () => {
    const title = newTitle.trim();
    if (!title || busy) return;
    setBusy(true);
    setError(null);
    try {
      const playlist = await createServerPlaylist(title);
      setPlaylists((previous) => [playlist, ...previous]);
      setNewTitle('');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Playlist could not be created.');
    } finally {
      setBusy(false);
    }
  }, [busy, newTitle]);

  const deletePlaylist = useCallback((playlist: AccountPlaylist) => {
    Alert.alert('Delete playlist?', `“${playlist.title}” will be removed from your account.`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => {
        setBusy(true);
        deleteServerPlaylist(playlist.id).then(() => {
          setPlaylists((previous) => previous.filter((item) => item.id !== playlist.id));
          setActivePlaylist(null);
        }).catch((e) => setError(e instanceof Error ? e.message : 'Playlist could not be deleted.')).finally(() => setBusy(false));
      } },
    ]);
  }, []);

  const removePlaylistTrack = useCallback(async (track: PlayerTrack) => {
    if (!activePlaylist || !track.onlineId) return;
    setBusy(true);
    try {
      await removeTrackFromServerPlaylist(activePlaylist.id, track.onlineId);
      setActivePlaylist((previous) => previous ? { ...previous, tracks: previous.tracks.filter((entry) => entry.track.id !== track.id), trackCount: Math.max(0, previous.trackCount - 1) } : previous);
      setPlaylists((previous) => previous.map((item) => item.id === activePlaylist.id ? { ...item, trackCount: Math.max(0, item.trackCount - 1) } : item));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'The recording could not be removed.');
    } finally {
      setBusy(false);
    }
  }, [activePlaylist]);

  const removeDownloadedTrack = useCallback((track: PlayerTrack) => {
    if (!track.onlineId) return;
    Alert.alert('Remove offline copy?', `“${track.title}” will be deleted from this device.`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Remove', style: 'destructive', onPress: () => {
        void removeDownload(track.onlineId!).then((removed) => {
          if (removed) {
            setDownloads((previous) => previous.filter((item) => item.id !== track.id));
            setDownloadEntries((previous) => previous.filter((entry) => entry.onlineId !== track.onlineId));
          }
        });
      } },
    ]);
  }, []);

  const visibleTracks = useMemo(() => {
    const list = section === 'downloads' ? downloads : section === 'favorites' ? favorites : section === 'history' ? history : activePlaylist?.tracks.map((entry) => toPlayerTrack(entry.track)) ?? [];
    const term = query.trim().toLocaleLowerCase();
    return term ? list.filter((track) => `${track.title} ${track.artist}`.toLocaleLowerCase().includes(term)) : list;
  }, [activePlaylist, downloads, favorites, history, query, section]);

  if (section !== 'downloads' && session.status !== 'loading' && !session.signedIn) {
    return (
      <View style={styles.emptyWrap}>
        <Surface radius={22} style={styles.emptyCard}>
          <View style={styles.emptyIcon}><Ionicons name="cloud-outline" size={25} color={t.accent} /></View>
          <Text style={styles.title}>Your library, everywhere</Text>
          <Text style={styles.description}>Sign in to sync favorites, listening history, and playlists with IslamicLib on the web and desktop.</Text>
          <PrimaryButton label="Sign in" icon="log-in-outline" onPress={onSignIn} style={{ alignSelf: 'stretch', marginTop: 14 }} />
        </Surface>
      </View>
    );
  }

  const title = section === 'downloads' ? 'Offline downloads' : section === 'favorites' ? 'Favorites' : section === 'playlists' ? 'Playlists' : 'Listening history';
  const description = section === 'downloads' ? `${downloads.length} recordings saved on this device` : section === 'favorites' ? `${favorites.length} recordings saved to your account` : section === 'playlists' ? `${playlists.length} playlists synced to your account` : `${history.length} recently played recordings`;
  const itemForRow = (track: PlayerTrack, index: number) => (
    <TrackRow
      key={`${track.id}-${index}`}
      track={track}
      index={index}
      subtitle={track.artist}
      isCurrent={player.currentTrack?.id === track.id}
      isFavorite={section === 'downloads' ? localFavorites.has(track.id) : serverFavoriteIds.has(track.id)}
      onPressIndex={(selected) => player.playQueue(visibleTracks, selected)}
      onToggleFavoriteId={(id) => section === 'downloads' ? toggleLocalFavorite(id) : void toggleServerFavorite(id)}
      onLongPressTrack={(selected) => Alert.alert(selected.title, selected.artist, [
        { text: 'Play now', onPress: () => player.playTrack(selected) },
        { text: 'Add to queue', onPress: () => player.addToQueue(selected) },
        ...(section === 'playlists' ? [{ text: 'Remove from playlist', style: 'destructive' as const, onPress: () => void removePlaylistTrack(selected) }] : []),
        ...(section === 'downloads' ? [{ text: 'Remove offline copy', style: 'destructive' as const, onPress: () => removeDownloadedTrack(selected) }] : []),
        { text: 'Cancel', style: 'cancel' },
      ])}
    />
  );

  return (
    <View style={styles.root}>
      <View style={styles.sectionIntro}>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={styles.title}>{activePlaylist?.title ?? title}</Text>
          <Text style={styles.description}>{activePlaylist ? `${activePlaylist.tracks.length} recordings · ${activePlaylist.visibility.toLowerCase()}` : description}</Text>
        </View>
        <Pressable onPress={() => void reload()} accessibilityRole="button" accessibilityLabel="Refresh library" style={styles.iconButton}>
          <Ionicons name="refresh-outline" size={18} color={t.text2} />
        </Pressable>
      </View>

      {section === 'playlists' && !activePlaylist && (
        <View style={styles.createRow}>
          <TextInput
            value={newTitle}
            onChangeText={setNewTitle}
            placeholder="Create a playlist"
            placeholderTextColor={t.text3}
            accessibilityLabel="New playlist name"
            maxLength={80}
            returnKeyType="done"
            onSubmitEditing={() => void createPlaylist()}
            style={styles.input}
          />
          <Pressable disabled={!newTitle.trim() || busy} onPress={() => void createPlaylist()} accessibilityRole="button" accessibilityLabel="Create playlist" style={[styles.createButton, (!newTitle.trim() || busy) && { opacity: 0.5 }]}>
            <Ionicons name="add" size={19} color={t.onAccent} />
            <Text style={styles.createButtonText}>Create</Text>
          </Pressable>
        </View>
      )}

      {activePlaylist && (
        <View style={styles.actionsRow}>
          <Pressable onPress={() => setActivePlaylist(null)} style={styles.actionChip}>
            <Ionicons name="chevron-back" size={15} color={t.text2} /><Text style={styles.actionText}>All playlists</Text>
          </Pressable>
          <Pressable onPress={() => playAll(visibleTracks)} style={[styles.actionChip, styles.accentChip]}>
            <Ionicons name="play" size={14} color={t.onAccent} /><Text style={[styles.actionText, { color: t.onAccent }]}>Play all</Text>
          </Pressable>
          <Pressable onPress={() => deletePlaylist(activePlaylist)} accessibilityLabel="Delete playlist" style={styles.actionIcon}>
            <Ionicons name="trash-outline" size={17} color={t.danger} />
          </Pressable>
        </View>
      )}

      {(section === 'favorites' || section === 'history' || Boolean(activePlaylist) || section === 'downloads') && !loading && (downloads.length || favorites.length || history.length || activePlaylist?.tracks.length) ? (
        <View style={styles.searchWrap}><SearchField value={query} onChangeText={setQuery} placeholder={`Search ${title.toLowerCase()}…`} /></View>
      ) : null}

      {section === 'playlists' && !activePlaylist && !loading && playlists.length > 0 ? (
        <ScrollView contentContainerStyle={styles.playlistList} showsVerticalScrollIndicator={false}>
          {playlists.map((playlist) => (
            <Pressable key={playlist.id} onPress={() => void openPlaylist(playlist.id)} style={({ pressed }) => [styles.playlistCard, pressed && { borderColor: t.accent }]}>
              <View style={[styles.playlistArt, { backgroundColor: t.accentSoft12 }]}><Ionicons name="musical-notes" size={21} color={t.accent} /></View>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={styles.playlistTitle} numberOfLines={1}>{playlist.title}</Text>
                <Text style={styles.playlistSub}>{playlist.trackCount} recordings · {playlist.visibility.toLowerCase()}</Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={t.text3} />
            </Pressable>
          ))}
        </ScrollView>
      ) : loading ? (
        <View style={styles.loading}><ActivityIndicator color={t.accent} /><Text style={styles.description}>Syncing your library…</Text></View>
      ) : error ? (
        <View style={styles.emptyWrap}><Surface radius={18} style={styles.emptyCard}><Ionicons name="cloud-offline-outline" size={27} color={t.danger} /><Text style={styles.title}>Library unavailable</Text><Text style={styles.description}>{error}</Text><PrimaryButton label="Try again" icon="refresh" onPress={() => void reload()} style={{ alignSelf: 'stretch', marginTop: 12 }} /></Surface></View>
      ) : visibleTracks.length > 0 ? (
        <FlatList
          data={visibleTracks}
          keyExtractor={(track, index) => `${track.id}-${index}`}
          renderItem={({ item, index }) => <View>{itemForRow(item, index)}{section === 'downloads' ? <DownloadMeta track={item} entries={downloadEntries} /> : null}</View>}
          contentContainerStyle={styles.trackList}
          showsVerticalScrollIndicator={false}
          initialNumToRender={12}
          windowSize={8}
        />
      ) : (
        <View style={styles.emptyWrap}>
          <Surface radius={20} style={styles.emptyCard}>
            <View style={styles.emptyIcon}><Ionicons name={section === 'downloads' ? 'cloud-download-outline' : section === 'favorites' ? 'heart-outline' : section === 'history' ? 'time-outline' : 'musical-notes-outline'} size={25} color={t.accent} /></View>
            <Text style={styles.title}>{query.trim() ? 'No matches' : section === 'downloads' ? 'Nothing saved offline' : section === 'favorites' ? 'No favorites yet' : section === 'history' ? 'No listening history' : activePlaylist ? 'This playlist is empty' : 'No playlists yet'}</Text>
            <Text style={styles.description}>{query.trim() ? 'Try a different title or artist.' : section === 'downloads' ? 'Save eligible recordings from Browse to listen without a connection.' : section === 'favorites' ? 'Tap the heart on a recording to keep it close. Favorites sync with your other devices.' : section === 'history' ? 'Recordings you stream while signed in will appear here and on the website.' : activePlaylist ? 'Add catalog recordings from Browse to build this playlist.' : 'Create a playlist to collect recordings for a mood or moment.'}</Text>
            {section === 'downloads' || section === 'playlists' ? <PrimaryButton label={section === 'downloads' ? 'Browse recordings' : 'Explore catalog'} icon="compass-outline" onPress={onBrowse} style={{ alignSelf: 'stretch', marginTop: 14 }} /> : null}
          </Surface>
        </View>
      )}
    </View>
  );
}

function DownloadMeta({ track, entries }: { track: PlayerTrack; entries: DownloadedEntry[] }) {
  const t = useTheme();
  const entry = entries.find((item) => item.id === track.id);
  if (!entry) return null;
  return <Text style={{ color: t.text3, fontSize: 10.5, marginLeft: 68, marginTop: -7, marginBottom: 5, fontFamily: t.fonts.ui }}>{formatBytes(entry.size)} · Saved {new Date(entry.addedAt).toLocaleDateString()}</Text>;
}

const createStyles = (t: ReturnType<typeof useTheme>) => StyleSheet.create({
  root: { flex: 1, minHeight: 0 },
  sectionIntro: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16, paddingTop: 5, paddingBottom: 8 },
  title: { color: t.text, fontFamily: t.fonts.uiBold, fontSize: 17, letterSpacing: -0.25 },
  description: { color: t.text2, fontFamily: t.fonts.ui, fontSize: 11.5, lineHeight: 17, marginTop: 3 },
  iconButton: { width: 40, height: 40, borderRadius: 14, borderWidth: 1, borderColor: t.line, backgroundColor: t.surface, alignItems: 'center', justifyContent: 'center' },
  createRow: { flexDirection: 'row', gap: 8, paddingHorizontal: 16, paddingBottom: 10 },
  input: { flex: 1, minWidth: 0, height: 44, paddingHorizontal: 13, borderRadius: 14, borderWidth: 1, borderColor: t.line, backgroundColor: t.surface, color: t.text, fontFamily: t.fonts.ui, fontSize: 13 },
  createButton: { height: 44, borderRadius: 14, paddingHorizontal: 14, gap: 5, backgroundColor: t.accent, flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  createButtonText: { color: t.onAccent, fontFamily: t.fonts.uiBold, fontSize: 12 },
  actionsRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16, paddingBottom: 8 },
  actionChip: { flexDirection: 'row', alignItems: 'center', gap: 5, minHeight: 36, paddingHorizontal: 10, borderRadius: 12, borderWidth: 1, borderColor: t.line, backgroundColor: t.surface },
  accentChip: { backgroundColor: t.accent, borderColor: t.accent },
  actionText: { color: t.text2, fontFamily: t.fonts.uiSemiBold, fontSize: 11.5 },
  actionIcon: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center', marginLeft: 'auto' },
  searchWrap: { paddingHorizontal: 16, paddingBottom: 6 },
  playlistList: { paddingHorizontal: 14, paddingBottom: 20, gap: 8 },
  playlistCard: { minHeight: 70, flexDirection: 'row', alignItems: 'center', gap: 12, padding: 11, borderRadius: 17, backgroundColor: t.surface, borderWidth: 1, borderColor: t.line },
  playlistArt: { width: 46, height: 46, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  playlistTitle: { color: t.text, fontFamily: t.fonts.uiSemiBold, fontSize: 13 },
  playlistSub: { color: t.text3, fontFamily: t.fonts.ui, fontSize: 11, marginTop: 4, textTransform: 'capitalize' },
  trackList: { paddingHorizontal: 7, paddingBottom: 22 },
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 },
  emptyWrap: { flex: 1, justifyContent: 'center', padding: 16 },
  emptyCard: { alignItems: 'center', padding: 22, gap: 7 },
  emptyIcon: { width: 56, height: 56, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: t.accentSoft12, marginBottom: 4 },
});
