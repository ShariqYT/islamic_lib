import { ScreenHeading } from '../components/ui';
/**
 * Screen 7 — Online Catalog (Browse Tab) from IslamicLib Player UI Showcase:
 * - Header: "Online Catalog" + refresh button
 * - Search bar: "Search nasheeds, artists, albums..."
 * - Filter pills: All | Artists | Albums | Playlists
 * - Trending Now 2-column featured square cards with floating circular Play button
 * - Explore by Category 4-tile icon grid (Nasheeds, Qur'an, Duas, More)
 * - Track / Artist / Album / Playlist list below
 */
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  DeviceEventEmitter,
  FlatList,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Image } from 'expo-image';
import Ionicons from '@expo/vector-icons/Ionicons';
import { LinearGradient } from 'expo-linear-gradient';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNotchSafePadding } from '../theme/safeArea';
import { useTheme } from '../theme/ThemeContext';
import { mix, withAlpha } from '../theme/tokens';
import {
  artworkUrl,
  formatTime,
  getAllTracks,
  getMediaUrl,
  getTrending,
  isFavorite,
  addTrackToServerPlaylist,
  listServerPlaylists,
  searchCatalog,
  setFavorite,
  type AccountPlaylistSummary,
  type OnlineTrack,
} from '../api';
import { useSession } from '../auth/SessionContext';
import { usePlayer } from '../player/PlayerContext';
import { downloadTrack, downloadedIds, removeDownload } from '../downloads';
import { Artwork } from '../components/Artwork';
import { SearchField, IconBtn } from '../components/ui';
import { HorizontalScrollRow } from '../components/HorizontalScrollRow';
import { CatalogCollectionSection } from './CatalogCollectionSection';
import { EqualizerModal } from '../components/EqualizerModal';

/**
 * "All" is the whole published catalogue (paged, unbounded by the 50-row page
 * limit); "Trending" is its own view backed by the play-history chart. They used
 * to be one list, so the catalogue looked like it held only a couple of tracks.
 */
type CatalogView = 'All' | 'Trending' | 'New releases' | 'Public playlists';
type CatalogFilters = { language: string; recordingType: string; instrumentation: string; mood: string; sort: 'recent' | 'title'; lyrics: boolean };
const EMPTY_FILTERS: CatalogFilters = { language: '', recordingType: '', instrumentation: '', mood: '', sort: 'recent', lyrics: false };
const LANGUAGE_OPTIONS = ['Arabic', 'Bengali', 'English', 'Malay', 'Turkish', 'Urdu', 'Other'];
const MOOD_OPTIONS = [['CALM', 'Calm'], ['SLEEP', 'Sleep'], ['FOCUS', 'Focus'], ['KIDS', 'Kids'], ['RAMADAN', 'Ramadan'], ['EID', 'Eid']] as const;

function filterCount(filters: CatalogFilters): number {
  return Number(Boolean(filters.language)) + Number(Boolean(filters.recordingType)) + Number(Boolean(filters.instrumentation)) + Number(Boolean(filters.mood)) + Number(filters.sort !== 'recent') + Number(filters.lyrics);
}

export function OnlineScreen({
  onRequestSignIn,
  onNavigateTab,
}: {
  onRequestSignIn: () => void;
  onNavigateTab?: (route: string) => void;
}) {
  const t = useTheme();
  const notch = useNotchSafePadding();
  const styles = useMemo(() => createStyles(t), [t]);
  const session = useSession();
  const player = usePlayer();
  const [view, setView] = useState<CatalogView>('All');
  const [itemsPage, setItemsPage] = useState(1);
  const [itemsPages, setItemsPages] = useState(1);
  const [loadingMore, setLoadingMore] = useState(false);
  const [query, setQuery] = useState('');
  const [items, setItems] = useState<OnlineTrack[]>([]);
  const [trendingItems, setTrendingItems] = useState<OnlineTrack[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [favoriteIds, setFavoriteIds] = useState<Set<string>>(new Set());
  const [playingSlug, setPlayingSlug] = useState<string | null>(null);
  const [downloaded, setDownloaded] = useState<Set<string>>(new Set());
  const [downloading, setDownloading] = useState<Set<string>>(new Set());
  const [filterOpen, setFilterOpen] = useState(false);
  const [filters, setFilters] = useState<CatalogFilters>(EMPTY_FILTERS);
  const [draftFilters, setDraftFilters] = useState<CatalogFilters>(EMPTY_FILTERS);
  const [serverSearchActive, setServerSearchActive] = useState(false);
  const [playlistPickerTrack, setPlaylistPickerTrack] = useState<OnlineTrack | null>(null);
  const [playlistChoices, setPlaylistChoices] = useState<AccountPlaylistSummary[]>([]);
  const [playlistPickerLoading, setPlaylistPickerLoading] = useState(false);
  const [savingPlaylistId, setSavingPlaylistId] = useState<string | null>(null);
  const [equalizerOpen, setEqualizerOpen] = useState(false);

  useEffect(() => {
    downloadedIds().then(setDownloaded).catch(() => {});
  }, []);

  const toggleDownload = useCallback(
    async (item: OnlineTrack) => {
      if (!session.signedIn) {
        onRequestSignIn();
        return;
      }
      const target = item.id;
      if (downloaded.has(target)) {
        const ok = await removeDownload(target).catch(() => false);
        if (ok) {
          setDownloaded((prev) => {
            const next = new Set(prev);
            next.delete(target);
            return next;
          });
        }
        return;
      }
      if (downloading.has(target)) return;
      setDownloading((prev) => new Set(prev).add(target));
      try {
        const result = await downloadTrack(item);
        if (result !== 'exists') {
          setDownloaded((prev) => new Set(prev).add(target));
        }
      } catch (e: any) {
        const status = typeof e?.status === 'number' ? ` (HTTP ${e.status})` : '';
        Alert.alert('Download failed', `${e?.message ?? 'Could not save this recording.'}${status}`);
      } finally {
        setDownloading((prev) => {
          const next = new Set(prev);
          next.delete(target);
          return next;
        });
      }
    },
    [session.signedIn, onRequestSignIn, downloaded, downloading],
  );

  const loadTrending = useCallback(async () => {
    setLoading(true);
    setError(null);
    // Two different questions, two different feeds. "All" is the complete
    // published catalogue, paged (the API caps a page at 50 rows, so a single
    // request could never be "all"); "Trending" is the separate chart ranked by
    // play history and lives on its own view.
    const [trendingResult, catalogueResult] = await Promise.allSettled([
      getTrending(20),
      getAllTracks(1, 50),
    ]);
    const trending =
      trendingResult.status === 'fulfilled' ? trendingResult.value.items : [];
    const cataloguePage =
      catalogueResult.status === 'fulfilled' ? catalogueResult.value : null;
    const catalogue = cataloguePage?.items ?? [];
    setTrendingItems(trending);
    setItems(catalogue);
    if (catalogueResult.status === 'rejected' || trendingResult.status === 'rejected') {
      setError(catalogueResult.status === 'rejected' ? 'Could not load the catalogue. Check your connection and refresh.' : 'Trending is unavailable. Refresh to try again.');
    }
    setItemsPage(1);
    setItemsPages(Math.max(1, cataloguePage?.pages ?? 1));
    setServerSearchActive(false);
    setLoading(false);
  }, []);

  /** Next page of the catalogue, appended to what is already on screen. */
  const loadMoreItems = useCallback(async () => {
    if (loadingMore || loading || itemsPage >= itemsPages) return;
    setLoadingMore(true);
    try {
      const next = serverSearchActive
        ? await searchCatalog(query.trim(), itemsPage + 1, 30, filters.sort, {
            lyrics: filters.lyrics ? query.trim() : undefined,
            language: filters.language,
            recordingType: filters.recordingType,
            instrumentation: filters.instrumentation,
            mood: filters.mood,
          })
        : await getAllTracks(itemsPage + 1, 50);
      setItems((prev) => {
        const seen = new Set(prev.map((tr) => tr.id));
        return [...prev, ...next.items.filter((tr) => !seen.has(tr.id))];
      });
      setItemsPage(next.page);
      setItemsPages(Math.max(1, next.pages));
    } catch {
      // A failed page leaves the already-loaded rows intact.
    } finally {
      setLoadingMore(false);
    }
  }, [filters, itemsPage, itemsPages, loading, loadingMore, query, serverSearchActive]);

  const runSearch = useCallback(
    async (q: string, selectedFilters: CatalogFilters = filters) => {
      const trimmed = q.trim();
      const hasFilters = filterCount(selectedFilters) > 0;
      if (!trimmed && !hasFilters) {
        loadTrending();
        return;
      }
      setLoading(true);
      setError(null);
      try {
        const page = await searchCatalog(trimmed, 1, 30, selectedFilters.sort, {
          lyrics: selectedFilters.lyrics ? trimmed : undefined,
          language: selectedFilters.language,
          recordingType: selectedFilters.recordingType,
          instrumentation: selectedFilters.instrumentation,
          mood: selectedFilters.mood,
        });
        setItems(page.items);
        setItemsPage(page.page);
        setItemsPages(Math.max(1, page.pages));
        setServerSearchActive(true);
      } catch {
        setItems([]);
        setError('Search is unavailable. Check your connection and retry.');
      } finally {
        setLoading(false);
      }
    },
    [filters, loadTrending],
  );

  useEffect(() => {
    if (session.status !== 'loading') loadTrending();
  }, [session.status, loadTrending]);

  useEffect(() => {
    if (!session.signedIn || items.length === 0) return;
    let cancelled = false;
    Promise.all(
      items
        .slice(0, 30)
        .map((tr) => isFavorite(tr.id).then((fav) => ({ id: tr.id, fav }))),
    )
      .then((results) => {
        if (cancelled) return;
        setFavoriteIds((prev) => {
          const next = new Set(prev);
          for (const { id, fav } of results) {
            if (fav) next.add(id);
            else next.delete(id);
          }
          return next;
        });
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [session.signedIn, items]);

  const playOnline = useCallback(
    async (track: OnlineTrack) => {
      if (!session.signedIn) {
        onRequestSignIn();
        return;
      }
      setPlayingSlug(track.slug);
      try {
        const { url } = await getMediaUrl(track.slug);
        player.playTrack({
          id: track.id,
          title: track.title,
          artist: track.artist,
          durationMs: Math.round((track.durationSeconds ?? 0) * 1000),
          source: { type: 'remote', url, slug: track.slug },
          seed: `${track.id}|${track.title}`,
          artworkUrl: artworkUrl(track),
          onlineId: track.id,
          onlineSlug: track.slug,
        });
      } catch (e: any) {
        setError(
          e?.status === 401 || e?.status === 403
            ? 'Sign in from Settings to stream full catalog tracks.'
            : e?.message ?? 'This recording could not be played.',
        );
      } finally {
        setPlayingSlug(null);
      }
    },
    [session.signedIn, onRequestSignIn, player],
  );

  const toggleFav = useCallback(
    async (track: OnlineTrack) => {
      const now = !favoriteIds.has(track.id);
      setFavoriteIds((prev) => {
        const next = new Set(prev);
        if (now) next.add(track.id);
        else next.delete(track.id);
        return next;
      });
      if (session.signedIn) {
        const saved = await setFavorite(track.id, now).catch(() => false);
        if (saved) DeviceEventEmitter.emit('islamiclib-cloud-library-changed');
      }
    },
    [session.signedIn, favoriteIds],
  );

  const openPlaylistPicker = useCallback(async (track: OnlineTrack) => {
    if (!session.signedIn) {
      onRequestSignIn();
      return;
    }
    setPlaylistPickerTrack(track);
    setPlaylistPickerLoading(true);
    try {
      const page = await listServerPlaylists(1, 50);
      setPlaylistChoices(page.items);
    } catch (e) {
      setPlaylistChoices([]);
      Alert.alert('Playlists unavailable', e instanceof Error ? e.message : 'Your playlists could not be loaded.');
    } finally {
      setPlaylistPickerLoading(false);
    }
  }, [onRequestSignIn, session.signedIn]);

  const addToPlaylist = useCallback(async (playlist: AccountPlaylistSummary) => {
    if (!playlistPickerTrack) return;
    setSavingPlaylistId(playlist.id);
    try {
      await addTrackToServerPlaylist(playlist.id, playlistPickerTrack.id);
      DeviceEventEmitter.emit('islamiclib-cloud-library-changed');
      setPlaylistPickerTrack(null);
      Alert.alert('Added to playlist', `“${playlistPickerTrack.title}” was added to “${playlist.title}”.`);
    } catch (e) {
      Alert.alert('Could not add recording', e instanceof Error ? e.message : 'Try again in a moment.');
    } finally {
      setSavingPlaylistId(null);
    }
  }, [playlistPickerTrack]);

  const filteredItems = useMemo(() => {
    if (serverSearchActive) return items;
    const base = items;
    const q = query.trim().toLowerCase();
    if (!q) return base;
    return base.filter(
      (tr) =>
        tr.title.toLowerCase().includes(q) ||
        tr.artist.toLowerCase().includes(q) ||
        (tr.album ?? '').toLowerCase().includes(q),
    );
  }, [items, query, serverSearchActive]);

  const applyFilters = useCallback(() => {
    const selected = { ...draftFilters };
    if (selected.lyrics && !query.trim()) {
      Alert.alert('Add a search term', 'Enter a word or phrase before searching inside lyrics.');
      return;
    }
    setFilters(selected);
    setFilterOpen(false);
    setView('All');
    void runSearch(query, selected);
  }, [draftFilters, query, runSearch]);

  const clearFilters = useCallback(() => {
    setFilters(EMPTY_FILTERS);
    setDraftFilters(EMPTY_FILTERS);
    setFilterOpen(false);
    setView('All');
    if (query.trim()) void runSearch(query, EMPTY_FILTERS);
    else loadTrending();
  }, [loadTrending, query, runSearch]);

  // The shelf shows the trending feed (max 4, two per row); the list below shows
  // every recording. Falling back to the catalogue keeps the shelf filled when
  // there is no listening history yet.
  const featuredCards = useMemo(() => {
    return trendingItems.slice(0, 4);
  }, [trendingItems]);

  const filterChoice = (label: string, active: boolean, onPress: () => void) => (
    <Pressable key={label} onPress={onPress} style={[styles.filterChoice, { backgroundColor: active ? t.accentSoft12 : t.surface, borderColor: active ? t.accent : t.line }]}>
      <Text style={{ color: active ? t.accent : t.text2, fontFamily: active ? t.fonts.uiSemiBold : t.fonts.ui, fontSize: 11.5 }}>{label}</Text>
    </Pressable>
  );

  return (
    <SafeAreaView
      style={[ styles.root, { paddingTop: notch.top } ]}
      edges={['left', 'right']}
    >
      {/* Top Header (Screen 7) */}
      <View style={styles.topHeader}>
        <ScreenHeading eyebrow="Discover" title="Online catalog" subtitle="Find your next recording" />
        <IconBtn
          name="options-outline"
          onPress={() => setEqualizerOpen(true)}
          accessibilityLabel="Open equalizer for online and device playback"
        />
        <IconBtn
          name="refresh"
          onPress={loadTrending}
          accessibilityLabel="Refresh catalog"
        />
      </View>

      {view === 'All' ? <>
      {/* Search Bar */}
      <View style={styles.searchRow}>
        <View style={{ flex: 1 }}>
          <SearchField
            value={query}
            onChangeText={(text) => {
              setQuery(text);
              // Clearing the field must bring the catalogue back, not leave the
              // previous search results on screen.
              if (text.trim().length === 0) {
                setView('All');
                if (filterCount(filters) > 0) void runSearch('', filters);
                else loadTrending();
              }
            }}
            placeholder="Search titles, artists, albums or lyrics…"
            onSubmitEditing={() => runSearch(query)}
          />
        </View>
        <Pressable
          onPress={() => { setDraftFilters({ ...filters }); setFilterOpen(true); }}
          accessibilityRole="button"
          accessibilityLabel={`Search filters${filterCount(filters) ? `, ${filterCount(filters)} active` : ''}`}
          style={[styles.filterButton, { borderColor: filterCount(filters) ? t.accent : t.line, backgroundColor: filterCount(filters) ? t.accentSoft12 : t.surface }]}
        >
          <Ionicons name="options-outline" size={18} color={filterCount(filters) ? t.accent : t.text2} />
          {filterCount(filters) > 0 ? <View style={[styles.filterBadge, { backgroundColor: t.accent }]}><Text style={[styles.filterBadgeText, { color: t.onAccent }]}>{filterCount(filters)}</Text></View> : null}
        </Pressable>
      </View>

      {filterCount(filters) > 0 ? (
        <View style={styles.activeFiltersRow}>
          <Text style={{ color: t.text2, fontFamily: t.fonts.ui, fontSize: 10.5, flex: 1 }}>{filterCount(filters)} search filter{filterCount(filters) === 1 ? '' : 's'} active</Text>
          <Pressable onPress={clearFilters} hitSlop={8}><Text style={{ color: t.accent, fontFamily: t.fonts.uiSemiBold, fontSize: 11 }}>Clear</Text></Pressable>
        </View>
      ) : null}
      </> : null}

      <HorizontalScrollRow contentContainerStyle={styles.viewSwitchRow}>
        {(['All', 'Trending', 'New releases', 'Public playlists'] as CatalogView[]).map((option) => {
          const active = view === option;
          const icon = option === 'Trending' ? 'trending-up' : option === 'New releases' ? 'sparkles-outline' : option === 'Public playlists' ? 'list-outline' : 'grid-outline';
          return (
            <Pressable
              key={option}
              onPress={() => {
                setView(option);
                if (option === 'Trending' && trendingItems.length === 0) loadTrending();
              }}
              style={[
                styles.viewSwitchBtn,
                {
                  backgroundColor: active ? t.accentSoft12 : 'transparent',
                  borderColor: active ? t.accent : t.line,
                },
              ]}
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
            >
              <Ionicons name={icon} size={13} color={active ? t.accent : t.text3} />
              <Text
                style={{
                  color: active ? t.accent : t.text2,
                  fontSize: 11.5,
                  fontFamily: active ? t.fonts.uiBold : t.fonts.uiMedium,
                }}
              >
                {option === 'All' ? 'All recordings' : option}
              </Text>
            </Pressable>
          );
        })}
      </HorizontalScrollRow>

      {view === 'New releases' || view === 'Public playlists' ? (
        <CatalogCollectionSection kind={view === 'New releases' ? 'releases' : 'public-playlists'} onRequestSignIn={onRequestSignIn} />
      ) : (
      <FlatList
        // All -> the paged catalogue; Trending -> the play-history chart, and the
        // shelf is omitted there because the list itself *is* the chart.
        data={view === 'Trending' ? trendingItems : filteredItems}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        onEndReachedThreshold={0.5}
        onEndReached={() => {
          if (view === 'All' && (serverSearchActive || !query.trim())) loadMoreItems();
        }}
        ListHeaderComponent={
          <View style={styles.headerSections}>
            {/* Trending Now 2-Column Featured Cards (Screen 7) */}
            {view === 'All' && featuredCards.length > 0 && (
              <>
                <View style={styles.sectionHeadingRow}>
                  <Text style={[styles.subHeading, { color: t.text, fontFamily: t.fonts.uiBold }]}>
                    Trending Now
                  </Text>
                  <Pressable
                    onPress={() => setView('Trending')}
                    hitSlop={8}
                    accessibilityRole="button"
                    accessibilityLabel="Open the trending page"
                  >
                    <Text style={{ color: t.accent, fontSize: 11.5, fontFamily: t.fonts.uiBold }}>
                      See all
                    </Text>
                  </Pressable>
                </View>
                <View style={styles.featuredGrid}>
                  {featuredCards.map((card, cIdx) => {
                    const art = artworkUrl(card);
                    return (
                      <Pressable
                        key={card.id}
                        onPress={() => playOnline(card)}
                        style={({ pressed }) => [
                          styles.featuredCard,
                          { borderColor: t.lineStrong },
                          pressed && { opacity: 0.9, transform: [{ scale: 0.98 }] },
                        ]}
                      >
                        <LinearGradient
                          colors={
                            cIdx === 0
                              ? ['#581c87', '#3b0764', '#140f26']
                              : ['#0f766e', '#1e3a8a', '#0f172a']
                          }
                          style={StyleSheet.absoluteFill}
                        />
                        {art && (
                          <Image
                            source={{ uri: art }}
                            style={StyleSheet.absoluteFill}
                            contentFit="cover"
                          />
                        )}
                        {/* Mosque/Horizon decorative silhouette */}
                        <View style={styles.cardHorizonSilhouette}>
                          <View style={styles.cardDome} />
                        </View>
                        <LinearGradient
                          colors={['transparent', 'rgba(8, 6, 18, 0.88)']}
                          style={styles.featuredOverlay}
                        >
                          <View style={{ flex: 1 }}>
                            <Text
                              style={[styles.featuredTitle, { fontFamily: t.fonts.uiBold }]}
                              numberOfLines={1}
                            >
                              {card.title}
                            </Text>
                            <Text
                              style={[styles.featuredArtist, { fontFamily: t.fonts.ui }]}
                              numberOfLines={1}
                            >
                              {card.artist}
                            </Text>
                          </View>
                          <View style={[styles.featuredPlayBtn, { backgroundColor: t.accent }]}>
                            <Ionicons
                              name="play"
                              size={15}
                              color="#ffffff"
                              style={{ marginLeft: 1.5 }}
                            />
                          </View>
                        </LinearGradient>
                      </Pressable>
                    );
                  })}
                </View>
              </>
            )}

            <Text
              style={[
                styles.subHeading,
                { color: t.text, fontFamily: t.fonts.uiBold, marginTop: 6 },
              ]}
            >
              {view === 'Trending' ? 'Trending Recordings' : 'All Recordings'}
            </Text>

            {error && (
              <View style={styles.errorBanner}>
                <Ionicons name="alert-circle" size={16} color={t.danger} />
                <Text style={styles.errorText}>{error}</Text>
              </View>
            )}
          </View>
        }
        ListEmptyComponent={!loading && !error ? <Text style={{ color: t.text2, padding: 16 }}>{view === 'Trending' ? 'No trending recordings yet.' : 'No recordings found.'}</Text> : undefined}
        renderItem={({ item }) => {
          const isCurrent = player.currentTrack?.id === item.id;
          const isLoadingThis = playingSlug === item.slug;
          const fav = favoriteIds.has(item.id);
          const isDownloaded = downloaded.has(item.id);
          const isDownloading = downloading.has(item.id);
          const art = artworkUrl(item);

          const subtitleText = `${item.artist}${item.album ? ` · ${item.album}` : ''}`;

          return (
            <Pressable
              onPress={() => playOnline(item)}
              style={({ pressed }) => [
                styles.row,
                isCurrent && styles.currentRow,
                pressed && !isCurrent && styles.pressed,
              ]}
            >
              <View style={styles.artWrap}>
                {art ? (
                  <Image
                    source={{ uri: art }}
                    style={styles.artImage}
                    contentFit="cover"
                  />
                ) : (
                  <Artwork seed={`${item.id}|${item.title}`} label={item.title} size={46} radius={11} />
                )}
                {isLoadingThis && (
                  <View style={styles.artOverlay}>
                    <ActivityIndicator color={t.accent} size="small" />
                  </View>
                )}
              </View>

              <View style={styles.meta}>
                <Text
                  style={[styles.title, isCurrent && { color: t.accent }]}
                  numberOfLines={1}
                >
                  {item.title}
                </Text>
                <Text style={styles.subtitle} numberOfLines={1}>
                  {subtitleText}
                </Text>
              </View>

              <Text style={styles.duration}>{formatTime(item.durationSeconds)}</Text>

              {item.downloadAllowed && (
                <Pressable
                  onPress={() => toggleDownload(item)}
                  hitSlop={10}
                  style={styles.star}
                >
                  {isDownloading ? (
                    <ActivityIndicator color={t.accent} size="small" />
                  ) : (
                    <Ionicons
                      name={isDownloaded ? 'checkmark-circle' : 'arrow-down-circle-outline'}
                      size={18}
                      color={isDownloaded ? t.accent : t.text3}
                    />
                  )}
                </Pressable>
              )}

              <Pressable
                onPress={() => toggleFav(item)}
                hitSlop={12}
                style={styles.star}
              >
                <Ionicons
                  name={fav ? 'heart' : 'heart-outline'}
                  size={18}
                  color={fav ? t.accent : t.text3}
                />
              </Pressable>
              <Pressable
                onPress={(event) => { event.stopPropagation(); void openPlaylistPicker(item); }}
                hitSlop={8}
                style={styles.star}
                accessibilityRole="button"
                accessibilityLabel={`Add ${item.title} to a playlist`}
              >
                <Ionicons name="ellipsis-horizontal" size={18} color={t.text3} />
              </Pressable>
            </Pressable>
          );
        }}
      />
      )}
      <Modal visible={filterOpen} transparent animationType="slide" statusBarTranslucent onRequestClose={() => setFilterOpen(false)}>
        <View style={styles.filterModalBackdrop}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setFilterOpen(false)} accessibilityLabel="Close search filters" />
          <View style={[styles.filterSheet, { backgroundColor: t.bgElev, borderColor: t.line }]}>
            <View style={[styles.pickerHandle, { backgroundColor: t.lineStrong }]} />
            <View style={styles.filterSheetHeader}>
              <View style={{ flex: 1 }}>
                <Text style={{ color: t.text, fontFamily: t.fonts.uiBold, fontSize: 18 }}>Refine your search</Text>
                <Text style={{ color: t.text2, fontFamily: t.fonts.ui, fontSize: 11, marginTop: 3 }}>Filter the full catalog by sound and language.</Text>
              </View>
              <Pressable onPress={() => setFilterOpen(false)} hitSlop={10} accessibilityLabel="Close filters"><Ionicons name="close" size={21} color={t.text2} /></Pressable>
            </View>

            <ScrollView style={{ maxHeight: 460 }} contentContainerStyle={{ gap: 15, paddingBottom: 12 }} showsVerticalScrollIndicator={false}>
              <View>
                <Text style={styles.filterGroupLabel}>LANGUAGE</Text>
                <View style={styles.filterChoices}>
                  {filterChoice('Any', !draftFilters.language, () => setDraftFilters((prev) => ({ ...prev, language: '' })))}
                  {LANGUAGE_OPTIONS.map((language) => filterChoice(language, draftFilters.language === language, () => setDraftFilters((prev) => ({ ...prev, language: prev.language === language ? '' : language }))))}
                </View>
              </View>
              <View>
                <Text style={styles.filterGroupLabel}>RECORDING TYPE</Text>
                <View style={styles.filterChoices}>
                  {filterChoice('Nasheed & naat', !draftFilters.recordingType, () => setDraftFilters((prev) => ({ ...prev, recordingType: '' })))}
                  {filterChoice('Nasheed', draftFilters.recordingType === 'NASHEED', () => setDraftFilters((prev) => ({ ...prev, recordingType: prev.recordingType === 'NASHEED' ? '' : 'NASHEED' })))}
                  {filterChoice('Naat', draftFilters.recordingType === 'NAAT', () => setDraftFilters((prev) => ({ ...prev, recordingType: prev.recordingType === 'NAAT' ? '' : 'NAAT' })))}
                </View>
              </View>
              <View>
                <Text style={styles.filterGroupLabel}>PERFORMANCE</Text>
                <View style={styles.filterChoices}>
                  {filterChoice('Any', !draftFilters.instrumentation, () => setDraftFilters((prev) => ({ ...prev, instrumentation: '' })))}
                  {filterChoice('Vocals only', draftFilters.instrumentation === 'VOCALS_ONLY', () => setDraftFilters((prev) => ({ ...prev, instrumentation: prev.instrumentation === 'VOCALS_ONLY' ? '' : 'VOCALS_ONLY' })))}
                  {filterChoice('With daff', draftFilters.instrumentation === 'DAFF', () => setDraftFilters((prev) => ({ ...prev, instrumentation: prev.instrumentation === 'DAFF' ? '' : 'DAFF' })))}
                  {filterChoice('With instruments', draftFilters.instrumentation === 'INSTRUMENTS', () => setDraftFilters((prev) => ({ ...prev, instrumentation: prev.instrumentation === 'INSTRUMENTS' ? '' : 'INSTRUMENTS' })))}
                </View>
              </View>
              <View>
                <Text style={styles.filterGroupLabel}>MOOD</Text>
                <View style={styles.filterChoices}>
                  {filterChoice('Any mood', !draftFilters.mood, () => setDraftFilters((prev) => ({ ...prev, mood: '' })))}
                  {MOOD_OPTIONS.map(([value, label]) => filterChoice(label, draftFilters.mood === value, () => setDraftFilters((prev) => ({ ...prev, mood: prev.mood === value ? '' : value }))))}
                </View>
              </View>
              <View>
                <Text style={styles.filterGroupLabel}>SORT</Text>
                <View style={styles.filterChoices}>
                  {filterChoice('Newest first', draftFilters.sort === 'recent', () => setDraftFilters((prev) => ({ ...prev, sort: 'recent' })))}
                  {filterChoice('Title A–Z', draftFilters.sort === 'title', () => setDraftFilters((prev) => ({ ...prev, sort: 'title' })))}
                </View>
              </View>
              <Pressable onPress={() => setDraftFilters((prev) => ({ ...prev, lyrics: !prev.lyrics }))} style={[styles.lyricsOption, { borderColor: t.line, backgroundColor: t.surface }]}>
                <View style={[styles.checkBox, { borderColor: draftFilters.lyrics ? t.accent : t.lineStrong, backgroundColor: draftFilters.lyrics ? t.accent : 'transparent' }]}>{draftFilters.lyrics ? <Ionicons name="checkmark" size={13} color={t.onAccent} /> : null}</View>
                <View style={{ flex: 1 }}><Text style={{ color: t.text, fontFamily: t.fonts.uiSemiBold, fontSize: 12 }}>Search inside lyrics</Text><Text style={{ color: t.text3, fontFamily: t.fonts.ui, fontSize: 10.5, marginTop: 2 }}>Uses the text in the search field.</Text></View>
              </Pressable>
            </ScrollView>

            <View style={styles.filterFooter}>
              <Pressable onPress={clearFilters} style={styles.resetFilters}><Text style={{ color: t.text2, fontFamily: t.fonts.uiSemiBold, fontSize: 12 }}>Reset</Text></Pressable>
              <Pressable onPress={applyFilters} style={[styles.applyFilters, { backgroundColor: t.accent }]}><Text style={{ color: t.onAccent, fontFamily: t.fonts.uiBold, fontSize: 12 }}>Show results</Text><Ionicons name="arrow-forward" size={15} color={t.onAccent} /></Pressable>
            </View>
          </View>
        </View>
      </Modal>
      <Modal visible={playlistPickerTrack !== null} transparent animationType="slide" statusBarTranslucent onRequestClose={() => setPlaylistPickerTrack(null)}>
        <View style={styles.pickerBackdrop}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setPlaylistPickerTrack(null)} accessibilityLabel="Close playlist picker" />
          <View style={[styles.pickerSheet, { backgroundColor: t.bgElev, borderColor: t.line }]}>
            <View style={[styles.pickerHandle, { backgroundColor: t.lineStrong }]} />
            <Text style={[styles.pickerTitle, { color: t.text, fontFamily: t.fonts.uiBold }]}>Add to playlist</Text>
            <Text style={[styles.pickerSubtitle, { color: t.text2, fontFamily: t.fonts.ui }]} numberOfLines={1}>{playlistPickerTrack?.title ?? 'Choose a collection'}</Text>
            {playlistPickerLoading ? (
              <ActivityIndicator color={t.accent} style={{ marginVertical: 24 }} />
            ) : playlistChoices.length ? (
              <FlatList
                data={playlistChoices}
                keyExtractor={(playlist) => playlist.id}
                style={{ maxHeight: 340, marginTop: 12 }}
                renderItem={({ item: playlist }) => (
                  <Pressable disabled={savingPlaylistId !== null} onPress={() => void addToPlaylist(playlist)} style={styles.pickerRow}>
                    <View style={[styles.pickerIcon, { backgroundColor: t.accentSoft12 }]}><Ionicons name="musical-notes-outline" size={18} color={t.accent} /></View>
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <Text style={[styles.pickerRowTitle, { color: t.text, fontFamily: t.fonts.uiSemiBold }]} numberOfLines={1}>{playlist.title}</Text>
                      <Text style={[styles.pickerRowSub, { color: t.text3, fontFamily: t.fonts.ui }]}>{playlist.trackCount} recordings</Text>
                    </View>
                    {savingPlaylistId === playlist.id ? <ActivityIndicator color={t.accent} size="small" /> : <Ionicons name="add-circle-outline" size={20} color={t.accent} />}
                  </Pressable>
                )}
              />
            ) : (
              <View style={styles.pickerEmpty}>
                <Text style={[styles.pickerSubtitle, { color: t.text2, fontFamily: t.fonts.ui }]}>Create a playlist in Library, then come back to add this recording.</Text>
                {onNavigateTab ? <Pressable onPress={() => { setPlaylistPickerTrack(null); onNavigateTab('Library'); }} style={[styles.pickerGoButton, { backgroundColor: t.accent }]}><Text style={{ color: t.onAccent, fontFamily: t.fonts.uiBold, fontSize: 12 }}>Open Library</Text></Pressable> : null}
              </View>
            )}
            <Pressable onPress={() => setPlaylistPickerTrack(null)} style={styles.pickerCancel}><Text style={{ color: t.text2, fontFamily: t.fonts.uiSemiBold, fontSize: 12 }}>Cancel</Text></Pressable>
          </View>
        </View>
      </Modal>
      <EqualizerModal visible={equalizerOpen} onClose={() => setEqualizerOpen(false)} />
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
    screenTitle: {
      fontSize: 22,
      letterSpacing: -0.4,
    },
    searchRow: {
      paddingHorizontal: 16,
      paddingBottom: 8,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
    },
    filterButton: { width: 46, height: 46, borderRadius: 14, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
    filterBadge: { position: 'absolute', top: -4, right: -4, minWidth: 16, height: 16, borderRadius: 8, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 3 },
    filterBadgeText: { fontSize: 9, fontFamily: t.fonts.uiBold },
    activeFiltersRow: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 18, paddingBottom: 8, marginTop: -2 },
    viewSwitchRow: {
      flexDirection: 'row',
      gap: 8,
      paddingHorizontal: 16,
      paddingTop: 4,
      paddingBottom: 8,
    },
    viewSwitchBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      height: 32,
      paddingHorizontal: 12,
      borderRadius: 10,
      borderWidth: 1,
    },
    sectionHeadingRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    filterPillsRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      paddingHorizontal: 16,
      paddingBottom: 10,
    },
    filterPill: {
      minHeight: 48,
      paddingHorizontal: 14,
      borderRadius: 999,
      borderWidth: 1,
      alignItems: 'center',
      justifyContent: 'center',
    },
    filterPillText: {
      fontSize: 12,
    },
    headerSections: {
      paddingHorizontal: 6,
      paddingBottom: 8,
      gap: 10,
    },
    subHeading: {
      fontSize: 16,
      letterSpacing: -0.2,
    },
    featuredGrid: {
      flexDirection: 'row',
      gap: 10,
    },
    featuredCard: {
      flex: 1,
      aspectRatio: 1,
      borderRadius: 16,
      borderWidth: 1,
      overflow: 'hidden',
      justifyContent: 'flex-end',
    },
    cardHorizonSilhouette: {
      position: 'absolute',
      top: 26,
      left: 0,
      right: 0,
      alignItems: 'center',
      opacity: 0.32,
    },
    cardDome: {
      width: 68,
      height: 36,
      borderTopLeftRadius: 36,
      borderTopRightRadius: 36,
      backgroundColor: '#090614',
    },
    featuredOverlay: {
      paddingHorizontal: 11,
      paddingVertical: 10,
      flexDirection: 'row',
      alignItems: 'flex-end',
      gap: 8,
    },
    featuredTitle: {
      color: '#ffffff',
      fontSize: 13,
      marginBottom: 2,
    },
    featuredArtist: {
      color: 'rgba(255,255,255,0.75)',
      fontSize: 10.5,
    },
    featuredPlayBtn: {
      width: 30,
      height: 30,
      borderRadius: 15,
      alignItems: 'center',
      justifyContent: 'center',
    },
    categoryGrid: {
      flexDirection: 'row',
      gap: 8,
    },
    categoryTile: {
      flex: 1,
      paddingVertical: 12,
      paddingHorizontal: 6,
      borderRadius: 14,
      borderWidth: 1,
      alignItems: 'center',
      gap: 6,
    },
    categoryIconCircle: {
      width: 36,
      height: 36,
      borderRadius: 12,
      alignItems: 'center',
      justifyContent: 'center',
    },
    categoryLabel: {
      fontSize: 11,
    },
    listContent: {
      paddingHorizontal: 10,
      paddingBottom: 24,
    },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 10,
      paddingVertical: 7,
      borderRadius: 13,
      borderWidth: 1,
      borderColor: 'transparent',
    },
    currentRow: {
      backgroundColor: t.accentSoft12,
      borderColor: withAlpha(t.accent, 0.32),
    },
    pressed: {
      backgroundColor: withAlpha(t.text, 0.05),
    },
    artWrap: {
      width: 46,
      height: 46,
      borderRadius: 11,
      overflow: 'hidden',
    },
    artImage: {
      width: 46,
      height: 46,
      borderRadius: 11,
    },
    artOverlay: {
      position: 'absolute',
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      backgroundColor: 'rgba(0,0,0,0.55)',
      alignItems: 'center',
      justifyContent: 'center',
    },
    meta: {
      flex: 1,
      minWidth: 0,
      marginLeft: 12,
    },
    title: {
      color: t.text,
      fontSize: 13.5,
      fontFamily: t.fonts.uiSemiBold,
    },
    subtitle: {
      color: t.text2,
      fontSize: 11,
      fontFamily: t.fonts.ui,
      marginTop: 2,
    },
    duration: {
      color: t.text3,
      fontSize: 10.5,
      fontFamily: t.fonts.uiMedium,
      fontVariant: ['tabular-nums'],
      marginLeft: 8,
    },
    star: {
      width: 34,
      height: 34,
      alignItems: 'center',
      justifyContent: 'center',
    },
    pickerBackdrop: {
      flex: 1,
      justifyContent: 'flex-end',
      backgroundColor: 'rgba(0, 0, 0, 0.54)',
    },
    pickerSheet: {
      paddingTop: 10,
      paddingHorizontal: 18,
      paddingBottom: 24,
      borderTopLeftRadius: 26,
      borderTopRightRadius: 26,
      borderWidth: 1,
    },
    pickerHandle: { width: 36, height: 4, borderRadius: 2, alignSelf: 'center', marginBottom: 16 },
    pickerTitle: { fontSize: 17, textAlign: 'center', letterSpacing: -0.2 },
    pickerSubtitle: { fontSize: 11.5, lineHeight: 17, textAlign: 'center', marginTop: 4 },
    pickerRow: { minHeight: 62, flexDirection: 'row', alignItems: 'center', gap: 11, paddingVertical: 8, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: t.line },
    pickerIcon: { width: 40, height: 40, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
    pickerRowTitle: { fontSize: 12.5 },
    pickerRowSub: { fontSize: 10.5, marginTop: 3 },
    pickerEmpty: { alignItems: 'center', gap: 12, paddingHorizontal: 18, paddingVertical: 22 },
    pickerGoButton: { borderRadius: 12, paddingHorizontal: 16, paddingVertical: 11 },
    pickerCancel: { minHeight: 42, alignItems: 'center', justifyContent: 'center', marginTop: 8 },
    filterModalBackdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0, 0, 0, 0.54)' },
    filterSheet: { maxHeight: '90%', paddingTop: 10, paddingHorizontal: 18, paddingBottom: 24, borderTopLeftRadius: 26, borderTopRightRadius: 26, borderWidth: 1 },
    filterSheetHeader: { flexDirection: 'row', alignItems: 'center', gap: 14, marginBottom: 18 },
    filterGroupLabel: { color: t.text3, fontSize: 9.5, fontFamily: t.fonts.uiBold, letterSpacing: 1.1, marginBottom: 8 },
    filterChoices: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
    filterChoice: { minHeight: 34, paddingHorizontal: 11, borderRadius: 11, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
    lyricsOption: { minHeight: 58, flexDirection: 'row', alignItems: 'center', gap: 11, borderRadius: 14, borderWidth: 1, paddingHorizontal: 12 },
    checkBox: { width: 20, height: 20, borderRadius: 6, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
    filterFooter: { flexDirection: 'row', gap: 10, paddingTop: 12 },
    resetFilters: { height: 46, minWidth: 82, borderRadius: 14, borderWidth: 1, borderColor: t.line, backgroundColor: t.surface, alignItems: 'center', justifyContent: 'center' },
    applyFilters: { flex: 1, height: 46, borderRadius: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
    errorBanner: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      padding: 10,
      borderRadius: 11,
      backgroundColor: withAlpha(t.danger, 0.12),
    },
    errorText: {
      color: t.danger,
      fontSize: 12,
      flex: 1,
    },
  });
