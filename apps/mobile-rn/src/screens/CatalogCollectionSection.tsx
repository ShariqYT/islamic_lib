import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Alert, DeviceEventEmitter, FlatList, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useTheme } from '../theme/ThemeContext';
import { withAlpha } from '../theme/tokens';
import { useSession } from '../auth/SessionContext';
import { usePlayer, type PlayerTrack } from '../player/PlayerContext';
import {
  getNewReleases,
  getPublicPlaylist,
  searchCatalog,
  setFavorite,
  listPublicPlaylists,
  type CatalogRelease,
  type OnlineTrack,
  type PublicPlaylistSummary,
} from '../api';
import { TrackRow } from '../components/TrackRow';

type Kind = 'releases' | 'public-playlists';

function mapTrack(track: OnlineTrack): PlayerTrack {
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

export function CatalogCollectionSection({ kind, onRequestSignIn }: { kind: Kind; onRequestSignIn: () => void }) {
  const t = useTheme();
  const styles = useMemo(() => createStyles(t), [t]);
  const player = usePlayer();
  const session = useSession();
  const [releases, setReleases] = useState<CatalogRelease[]>([]);
  const [releasePage, setReleasePage] = useState(1);
  const [releasePages, setReleasePages] = useState(1);
  const [publicPlaylists, setPublicPlaylists] = useState<PublicPlaylistSummary[]>([]);
  const [playlistPage, setPlaylistPage] = useState(1);
  const [playlistPages, setPlaylistPages] = useState(1);
  const [activeRelease, setActiveRelease] = useState<CatalogRelease | null>(null);
  const [activePlaylist, setActivePlaylist] = useState<{ id: string; title: string; description?: string; tracks: PlayerTrack[] } | null>(null);
  const [tracks, setTracks] = useState<PlayerTrack[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [submittedQuery, setSubmittedQuery] = useState('');
  const [favoriteIds, setFavoriteIds] = useState<Set<string>>(new Set());

  const load = useCallback(async (page = 1, search = '') => {
    setLoading(true);
    setError(null);
    try {
      if (kind === 'releases') {
        const result = await getNewReleases(page, 24);
        setReleases(result.items);
        setReleasePage(result.page);
        setReleasePages(Math.max(1, result.pages));
      } else {
        const result = await listPublicPlaylists(page, 24, search);
        setPublicPlaylists(result.items);
        setPlaylistPage(result.page);
        setPlaylistPages(Math.max(1, result.pages));
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'This collection could not be loaded.');
    } finally {
      setLoading(false);
    }
  }, [kind]);

  useEffect(() => { void load(1, submittedQuery); }, [load, submittedQuery]);

  const openRelease = useCallback(async (release: CatalogRelease) => {
    setLoading(true);
    setError(null);
    try {
      const result = await searchCatalog('', 1, 50, 'recent', { album: release.title });
      setTracks(result.items.map(mapTrack));
      setActiveRelease(release);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Album recordings could not be loaded.');
    } finally {
      setLoading(false);
    }
  }, []);

  const openPlaylist = useCallback(async (playlist: PublicPlaylistSummary) => {
    setLoading(true);
    setError(null);
    try {
      const detail = await getPublicPlaylist(playlist.id);
      setActivePlaylist({ id: detail.id, title: detail.title, description: detail.description, tracks: detail.tracks.map((entry) => mapTrack(entry.track)) });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Playlist could not be opened.');
    } finally {
      setLoading(false);
    }
  }, []);

  const activeTracks = activeRelease ? tracks : activePlaylist?.tracks ?? [];
  const playList = useCallback((list: PlayerTrack[], index = 0) => {
    if (!session.signedIn) {
      onRequestSignIn();
      return;
    }
    if (list.length) player.playQueue(list, index);
  }, [onRequestSignIn, player, session.signedIn]);

  const toggleFavorite = useCallback(async (id: string) => {
    if (!session.signedIn) {
      onRequestSignIn();
      return;
    }
    const next = !favoriteIds.has(id);
    setFavoriteIds((previous) => {
      const updated = new Set(previous);
      next ? updated.add(id) : updated.delete(id);
      return updated;
    });
    const ok = await setFavorite(id, next);
    if (ok) DeviceEventEmitter.emit('islamiclib-cloud-library-changed');
    if (!ok) {
      setFavoriteIds((previous) => {
        const updated = new Set(previous);
        next ? updated.delete(id) : updated.add(id);
        return updated;
      });
      Alert.alert('Could not update favorite', 'Check your connection and try again.');
    }
  }, [favoriteIds, onRequestSignIn, session.signedIn]);

  const isDetail = Boolean(activeRelease || activePlaylist);
  const currentPage = kind === 'releases' ? releasePage : playlistPage;
  const pageCount = kind === 'releases' ? releasePages : playlistPages;
  const changePage = (next: number) => void load(next, submittedQuery);

  return (
    <View style={styles.root}>
      <View style={styles.sectionHead}>
        <View style={{ flex: 1, minWidth: 0 }}>
          {isDetail ? (
            <>
              <Text style={styles.eyebrow}>{activeRelease ? 'NEW RELEASE' : 'PUBLIC PLAYLIST'}</Text>
              <Text style={styles.title} numberOfLines={1}>{activeRelease?.title ?? activePlaylist?.title}</Text>
              <Text style={styles.subtitle} numberOfLines={1}>{activeRelease ? `${activeRelease.artist.name} · ${tracks.length} recordings` : `${activeTracks.length} recordings${activePlaylist?.description ? ` · ${activePlaylist.description}` : ''}`}</Text>
            </>
          ) : (
            <>
              <Text style={styles.eyebrow}>COMMUNITY CATALOG</Text>
              <Text style={styles.title}>{kind === 'releases' ? 'New releases' : 'Public playlists'}</Text>
              <Text style={styles.subtitle}>{kind === 'releases' ? 'Recently released albums from the catalog' : 'Playlists shared by listeners'}</Text>
            </>
          )}
        </View>
        {isDetail ? (
          <Pressable onPress={() => { setActiveRelease(null); setActivePlaylist(null); setTracks([]); }} accessibilityRole="button" accessibilityLabel={kind === 'releases' ? 'Back to new releases' : 'Back to public playlists'} style={styles.iconButton}><Ionicons name="chevron-back" size={19} color={t.text2} /></Pressable>
        ) : (
          <Pressable onPress={() => void load(currentPage, submittedQuery)} accessibilityRole="button" accessibilityLabel="Refresh collection" style={styles.iconButton}><Ionicons name="refresh-outline" size={18} color={t.text2} /></Pressable>
        )}
      </View>

      {!isDetail && kind === 'public-playlists' ? (
        <View style={styles.searchRow}>
          <Ionicons name="search" size={16} color={t.text3} />
          <TextInput value={query} onChangeText={setQuery} onSubmitEditing={() => setSubmittedQuery(query.trim())} returnKeyType="search" placeholder="Search public playlists…" placeholderTextColor={t.text3} style={styles.searchInput} accessibilityLabel="Search public playlists" />
          {query.trim() ? <Pressable onPress={() => { setQuery(''); setSubmittedQuery(''); }} hitSlop={8}><Ionicons name="close-circle" size={18} color={t.text3} /></Pressable> : null}
        </View>
      ) : null}

      {isDetail && activeTracks.length > 0 ? (
        <Pressable onPress={() => playList(activeTracks)} style={styles.playAll} accessibilityRole="button">
          <Ionicons name="play" size={15} color={t.onAccent} /><Text style={styles.playAllText}>Play all</Text>
        </Pressable>
      ) : null}

      {loading ? (
        <View style={styles.loading}><ActivityIndicator color={t.accent} /><Text style={styles.subtitle}>Loading…</Text></View>
      ) : error ? (
        <View style={styles.empty}><Ionicons name="cloud-offline-outline" size={27} color={t.danger} /><Text style={styles.titleSmall}>Collection unavailable</Text><Text style={styles.subtitle}>{error}</Text><Pressable onPress={() => void load(currentPage, submittedQuery)} style={styles.retry}><Text style={styles.retryText}>Try again</Text></Pressable></View>
      ) : isDetail ? (
        activeTracks.length ? (
          <FlatList
            data={activeTracks}
            keyExtractor={(track, index) => `${track.id}-${index}`}
            renderItem={({ item, index }) => <TrackRow track={item} index={index} subtitle={item.artist} isCurrent={player.currentTrack?.id === item.id} isFavorite={favoriteIds.has(item.id)} onPressIndex={(selected) => playList(activeTracks, selected)} onToggleFavoriteId={(id) => void toggleFavorite(id)} />}
            contentContainerStyle={styles.list}
            showsVerticalScrollIndicator={false}
          />
        ) : (
          <View style={styles.empty}><Ionicons name="musical-notes-outline" size={27} color={t.text3} /><Text style={styles.titleSmall}>No recordings in this album</Text></View>
        )
      ) : kind === 'releases' ? (
        releases.length ? (
          <FlatList
            data={releases}
            keyExtractor={(release) => release.id}
            renderItem={({ item }) => <Pressable onPress={() => void openRelease(item)} style={({ pressed }) => [styles.card, pressed && styles.pressed]}>
              <View style={[styles.art, { backgroundColor: t.accentSoft12 }]}><Text style={[styles.artMark, { color: t.accent, fontFamily: t.fonts.uiBold }]}>{item.title.trim().slice(0, 1).toUpperCase()}</Text><View style={[styles.artRing, { borderColor: withAlpha(t.accent, 0.22) }]} /></View>
              <View style={{ flex: 1, minWidth: 0 }}><Text style={styles.cardTitle} numberOfLines={1}>{item.title}</Text><Text style={styles.subtitle} numberOfLines={1}>{item.artist.name} · {item.trackCount} recordings</Text><Text style={styles.cardDate}>{item.releaseDate ? new Date(item.releaseDate).toLocaleDateString([], { year: 'numeric', month: 'short', day: 'numeric' }) : 'Release date unavailable'}</Text></View>
              <Ionicons name="chevron-forward" size={18} color={t.text3} />
            </Pressable>}
            contentContainerStyle={styles.list}
            showsVerticalScrollIndicator={false}
          />
        ) : <View style={styles.empty}><Ionicons name="albums-outline" size={27} color={t.text3} /><Text style={styles.titleSmall}>No dated releases yet</Text><Text style={styles.subtitle}>Albums with release dates will appear here.</Text></View>
      ) : (
        publicPlaylists.length ? (
          <FlatList
            data={publicPlaylists}
            keyExtractor={(playlist) => playlist.id}
            renderItem={({ item }) => <Pressable onPress={() => void openPlaylist(item)} style={({ pressed }) => [styles.card, pressed && styles.pressed]}>
              <View style={[styles.art, { backgroundColor: t.accentSoft12 }]}><Ionicons name="list" size={21} color={t.accent} /></View>
              <View style={{ flex: 1, minWidth: 0 }}><Text style={styles.cardTitle} numberOfLines={1}>{item.title}</Text><Text style={styles.subtitle} numberOfLines={2}>{item.description || `Shared by ${item.ownerName || 'an IslamicLib listener'}`}</Text><Text style={styles.cardDate}>{item.trackCount} recordings</Text></View>
              <Ionicons name="chevron-forward" size={18} color={t.text3} />
            </Pressable>}
            contentContainerStyle={styles.list}
            showsVerticalScrollIndicator={false}
          />
        ) : <View style={styles.empty}><Ionicons name="list-outline" size={27} color={t.text3} /><Text style={styles.titleSmall}>No public playlists</Text><Text style={styles.subtitle}>Public playlists shared by listeners will appear here.</Text></View>
      )}

      {!isDetail && !loading && !error && pageCount > 1 ? (
        <View style={styles.pagination}>
          <Pressable disabled={currentPage <= 1} onPress={() => changePage(currentPage - 1)} style={[styles.pageButton, currentPage <= 1 && { opacity: 0.4 }]}><Ionicons name="chevron-back" size={16} color={t.text2} /><Text style={styles.pageText}>Previous</Text></Pressable>
          <Text style={styles.pageCount}>Page {currentPage} of {pageCount}</Text>
          <Pressable disabled={currentPage >= pageCount} onPress={() => changePage(currentPage + 1)} style={[styles.pageButton, currentPage >= pageCount && { opacity: 0.4 }]}><Text style={styles.pageText}>Next</Text><Ionicons name="chevron-forward" size={16} color={t.text2} /></Pressable>
        </View>
      ) : null}
    </View>
  );
}

const createStyles = (t: ReturnType<typeof useTheme>) => StyleSheet.create({
  root: { flex: 1, minHeight: 0 },
  sectionHead: { minHeight: 68, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16, paddingBottom: 8 },
  eyebrow: { color: t.accent, fontFamily: t.fonts.uiBold, fontSize: 9, letterSpacing: 1.1, marginBottom: 3 },
  title: { color: t.text, fontFamily: t.fonts.uiBold, fontSize: 17, letterSpacing: -0.25 },
  titleSmall: { color: t.text, fontFamily: t.fonts.uiBold, fontSize: 14, textAlign: 'center' },
  subtitle: { color: t.text2, fontFamily: t.fonts.ui, fontSize: 11, lineHeight: 16, marginTop: 3 },
  iconButton: { width: 40, height: 40, borderRadius: 14, borderWidth: 1, borderColor: t.line, backgroundColor: t.surface, alignItems: 'center', justifyContent: 'center' },
  searchRow: { height: 46, flexDirection: 'row', alignItems: 'center', gap: 9, paddingHorizontal: 12, marginHorizontal: 16, marginBottom: 8, borderWidth: 1, borderColor: t.line, borderRadius: 14, backgroundColor: t.surface },
  searchInput: { flex: 1, minWidth: 0, color: t.text, fontFamily: t.fonts.ui, fontSize: 12 },
  playAll: { alignSelf: 'flex-start', height: 38, flexDirection: 'row', alignItems: 'center', gap: 7, paddingHorizontal: 14, marginLeft: 16, marginBottom: 7, borderRadius: 12, backgroundColor: t.accent },
  playAllText: { color: t.onAccent, fontFamily: t.fonts.uiBold, fontSize: 11.5 },
  list: { paddingHorizontal: 10, paddingBottom: 18, gap: 4 },
  card: { minHeight: 76, flexDirection: 'row', alignItems: 'center', gap: 12, padding: 10, borderRadius: 16, borderWidth: 1, borderColor: t.line, backgroundColor: t.surface },
  pressed: { borderColor: t.accent, backgroundColor: t.surface2 },
  art: { width: 52, height: 52, borderRadius: 14, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  artMark: { fontSize: 20, zIndex: 1 },
  artRing: { position: 'absolute', width: 42, height: 42, borderRadius: 12, borderWidth: 1, transform: [{ rotate: '45deg' }] },
  cardTitle: { color: t.text, fontFamily: t.fonts.uiSemiBold, fontSize: 12.5 },
  cardDate: { color: t.text3, fontFamily: t.fonts.ui, fontSize: 10, marginTop: 4 },
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 22, gap: 8 },
  retry: { minHeight: 40, justifyContent: 'center', paddingHorizontal: 14, borderRadius: 12, borderWidth: 1, borderColor: t.line, backgroundColor: t.surface, marginTop: 4 },
  retryText: { color: t.accent, fontFamily: t.fonts.uiBold, fontSize: 11.5 },
  pagination: { minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: t.line },
  pageButton: { minHeight: 42, flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 3 },
  pageText: { color: t.text2, fontFamily: t.fonts.uiSemiBold, fontSize: 11 },
  pageCount: { color: t.text3, fontFamily: t.fonts.ui, fontSize: 10.5 },
});
