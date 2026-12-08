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
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Image } from 'expo-image';
import Ionicons from '@expo/vector-icons/Ionicons';
import { LinearGradient } from 'expo-linear-gradient';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNotchSafePadding } from '../theme/safeArea';
import { HorizontalScrollRow } from '../components/HorizontalScrollRow';
import { useTheme } from '../theme/ThemeContext';
import { mix, withAlpha } from '../theme/tokens';
import {
  artworkUrl,
  formatTime,
  getAllTracks,
  getMediaUrl,
  getTrending,
  isFavorite,
  searchCatalog,
  setFavorite,
  type OnlineTrack,
} from '../api';
import { useSession } from '../auth/SessionContext';
import { usePlayer } from '../player/PlayerContext';
import { downloadTrack, downloadedIds, removeDownload } from '../downloads';
import { Artwork } from '../components/Artwork';
import { SearchField, IconBtn } from '../components/ui';

type FilterTab = 'All' | 'Artists' | 'Albums' | 'Playlists';
/**
 * "All" is the whole published catalogue (paged, unbounded by the 50-row page
 * limit); "Trending" is its own view backed by the play-history chart. They used
 * to be one list, so the catalogue looked like it held only a couple of tracks.
 */
type CatalogView = 'All' | 'Trending';

const SHOWCASE_ONLINE_TRACKS: OnlineTrack[] = [
  {
    id: 'cat-fiya',
    slug: 'fiya-hubban-nasheed',
    title: 'Fiya Hubban Nasheed',
    artist: 'Ahmed al Muqit',
    album: 'Echoes of Faith',
    durationSeconds: 219,
    artworkUrl: null,
    downloadAllowed: true,
  },
  {
    id: 'cat-soldier',
    slug: 'soldier-of-allah',
    title: 'Soldier of Allah',
    artist: 'Muhammad al Muqit',
    album: 'Path of Light',
    durationSeconds: 266,
    artworkUrl: null,
    downloadAllowed: true,
  },
  {
    id: 'cat-nidaa',
    slug: 'nidaa-nasheed',
    title: 'Nidaa (نشيدة جديدة)',
    artist: 'Rijal Al Fajr',
    album: 'Dawn Calls',
    durationSeconds: 232,
    artworkUrl: null,
    downloadAllowed: true,
  },
  {
    id: 'cat-mydunya',
    slug: 'my-dunya',
    title: 'My Dunya',
    artist: 'Abdullah Al Rifai',
    album: 'Reflections',
    durationSeconds: 319,
    artworkUrl: null,
    downloadAllowed: true,
  },
  {
    id: 'cat-ya-quluban',
    slug: 'ya-quluban',
    title: 'Ya Quluban E Sabirin',
    artist: 'Abdulla AlSinani',
    album: 'Patience & Peace',
    durationSeconds: 336,
    artworkUrl: null,
    downloadAllowed: true,
  },
  {
    id: 'cat-maula',
    slug: 'maula-ya-salli',
    title: 'Maula Ya Salli Wa Sallim',
    artist: 'Abu Ubaydah',
    album: 'Salawat Collection',
    durationSeconds: 332,
    artworkUrl: null,
    downloadAllowed: true,
  },
];

const CATEGORIES = [
  { id: 'Nasheeds', label: 'Nasheeds', icon: 'musical-notes' as const, color: '#a855f7' },
  { id: "Qur'an", label: "Qur'an", icon: 'book' as const, color: '#14b8a6' },
  { id: 'Duas', label: 'Duas', icon: 'heart' as const, color: '#ec4899' },
  { id: 'More', label: 'More', icon: 'ellipsis-horizontal' as const, color: '#6366f1' },
];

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
  const [filterTab, setFilterTab] = useState<FilterTab>('All');
  const [view, setView] = useState<CatalogView>('All');
  const [itemsPage, setItemsPage] = useState(1);
  const [itemsPages, setItemsPages] = useState(1);
  const [loadingMore, setLoadingMore] = useState(false);
  const [activeCategory, setActiveCategory] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [items, setItems] = useState<OnlineTrack[]>([]);
  const [trendingItems, setTrendingItems] = useState<OnlineTrack[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [favoriteIds, setFavoriteIds] = useState<Set<string>>(new Set());
  const [playingSlug, setPlayingSlug] = useState<string | null>(null);
  const [downloaded, setDownloaded] = useState<Set<string>>(new Set());
  const [downloading, setDownloading] = useState<Set<string>>(new Set());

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
    setTrendingItems(trending.length > 0 ? trending : catalogue);
    setItems(catalogue.length > 0 ? catalogue : SHOWCASE_ONLINE_TRACKS);
    setItemsPage(1);
    setItemsPages(Math.max(1, cataloguePage?.pages ?? 1));
    setLoading(false);
  }, []);

  /** Next page of the catalogue, appended to what is already on screen. */
  const loadMoreItems = useCallback(async () => {
    if (loadingMore || loading || itemsPage >= itemsPages) return;
    setLoadingMore(true);
    try {
      const next = await getAllTracks(itemsPage + 1, 50);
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
  }, [itemsPage, itemsPages, loading, loadingMore]);

  const runSearch = useCallback(
    async (q: string) => {
      const trimmed = q.trim();
      if (!trimmed) {
        loadTrending();
        return;
      }
      setLoading(true);
      setError(null);
      try {
        const page = await searchCatalog(trimmed, 1, 30);
        if (page.items.length > 0) {
          setItems(page.items);
        } else {
          setItems(
            SHOWCASE_ONLINE_TRACKS.filter(
              (tr) =>
                tr.title.toLowerCase().includes(trimmed.toLowerCase()) ||
                tr.artist.toLowerCase().includes(trimmed.toLowerCase()),
            ),
          );
        }
      } catch {
        setItems(
          SHOWCASE_ONLINE_TRACKS.filter(
            (tr) =>
              tr.title.toLowerCase().includes(trimmed.toLowerCase()) ||
              tr.artist.toLowerCase().includes(trimmed.toLowerCase()),
          ),
        );
      } finally {
        setLoading(false);
      }
    },
    [loadTrending],
  );

  useEffect(() => {
    if (session.status !== 'loading') loadTrending();
  }, [session.status, loadTrending]);

  useEffect(() => {
    if (!session.signedIn || items.length === 0) return;
    let cancelled = false;
    Promise.all(
      items
        .filter((tr) => !tr.id.startsWith('cat-'))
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
      // Showcase/preview tracks work immediately without network dependency
      if (track.id.startsWith('cat-')) {
        player.playTrack({
          id: track.id,
          title: track.title,
          artist: track.artist,
          durationMs: Math.round((track.durationSeconds ?? 220) * 1000),
          source: { type: 'local', uri: '' },
          seed: `${track.id}|${track.title}`,
        });
        return;
      }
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
      if (!track.id.startsWith('cat-') && session.signedIn) {
        await setFavorite(track.id, now).catch(() => {});
      }
    },
    [session.signedIn, favoriteIds],
  );

  const filteredItems = useMemo(() => {
    const base = items.length > 0 ? items : SHOWCASE_ONLINE_TRACKS;
    const q = query.trim().toLowerCase();
    if (!q) return base;
    return base.filter(
      (tr) =>
        tr.title.toLowerCase().includes(q) ||
        tr.artist.toLowerCase().includes(q) ||
        (tr.album ?? '').toLowerCase().includes(q),
    );
  }, [items, query]);

  // The shelf shows the trending feed (max 4, two per row); the list below shows
  // every recording. Falling back to the catalogue keeps the shelf filled when
  // there is no listening history yet.
  const featuredCards = useMemo(() => {
    const shelf = trendingItems.length > 0 ? trendingItems : filteredItems;
    return shelf.slice(0, 4);
  }, [trendingItems, filteredItems]);

  return (
    <SafeAreaView
      style={[ styles.root, { paddingTop: notch.top } ]}
      edges={['left', 'right']}
    >
      {/* Top Header (Screen 7) */}
      <View style={styles.topHeader}>
        <Text style={[styles.screenTitle, { color: t.text, fontFamily: t.fonts.uiBold }]}>
          Online Catalog
        </Text>
        <IconBtn
          name="refresh"
          onPress={loadTrending}
          accessibilityLabel="Refresh catalog"
        />
      </View>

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
                loadTrending();
              }
            }}
            placeholder="Search nasheeds, artists, albums..."
            onSubmitEditing={() => runSearch(query)}
          />
        </View>
      </View>

      {/* View switcher. Trending is a separate page in the catalogue's IA, not a
          filter of the same list: one is the whole library, the other is the
          play-history chart. */}
      <View style={styles.viewSwitchRow}>
        {(['All', 'Trending'] as CatalogView[]).map((option) => {
          const active = view === option;
          return (
            <Pressable
              key={option}
              onPress={() => {
                setView(option);
                // Trending has no pages to fetch; returning to All keeps what is
                // already loaded.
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
              <Ionicons
                name={option === 'Trending' ? 'trending-up' : 'grid-outline'}
                size={13}
                color={active ? t.accent : t.text3}
              />
              <Text
                style={{
                  color: active ? t.accent : t.text2,
                  fontSize: 11.5,
                  fontFamily: active ? t.fonts.uiBold : t.fonts.uiMedium,
                }}
              >
                {option === 'Trending' ? 'Trending' : 'All Recordings'}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {/* Kind filters apply to the All view only. Scrollable so a fifth filter or
          a narrow screen never clips the row. */}
      {view === 'All' && (
      <HorizontalScrollRow contentContainerStyle={styles.filterPillsRow}>
        {(['All', 'Artists', 'Albums', 'Playlists'] as FilterTab[]).map((tab) => {
          const active = filterTab === tab;
          return (
            <Pressable
              key={tab}
              onPress={() => setFilterTab(tab)}
              style={[
                styles.filterPill,
                {
                  backgroundColor: active ? t.accent : t.surface,
                  borderColor: active ? t.accent : t.lineStrong,
                },
              ]}
            >
              <Text
                style={[
                  styles.filterPillText,
                  {
                    color: active ? '#ffffff' : t.text2,
                    fontFamily: active ? t.fonts.uiBold : t.fonts.uiMedium,
                  },
                ]}
              >
                {tab}
              </Text>
            </Pressable>
          );
        })}
      </HorizontalScrollRow>
      )}

      <FlatList
        // All -> the paged catalogue; Trending -> the play-history chart, and the
        // shelf is omitted there because the list itself *is* the chart.
        data={view === 'Trending' ? trendingItems : filteredItems}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        onEndReachedThreshold={0.5}
        onEndReached={() => {
          if (view === 'All' && !query.trim()) loadMoreItems();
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

            {/* Explore by Category 4-Tile Grid (Screen 7) */}
            <Text
              style={[
                styles.subHeading,
                { color: t.text, fontFamily: t.fonts.uiBold, marginTop: 6 },
              ]}
            >
              Explore by Category
            </Text>
            <View style={styles.categoryGrid}>
              {CATEGORIES.map((cat) => {
                const isSelected = activeCategory === cat.id;
                return (
                  <Pressable
                    key={cat.id}
                    onPress={() => {
                      if (cat.id === "Qur'an" && onNavigateTab) {
                        onNavigateTab("Qur'an");
                        return;
                      }
                      if (cat.id === 'Duas' && onNavigateTab) {
                        onNavigateTab('Practice');
                        return;
                      }
                      setActiveCategory(isSelected ? null : cat.id);
                    }}
                    style={[
                      styles.categoryTile,
                      {
                        backgroundColor: isSelected
                          ? withAlpha(cat.color, 0.24)
                          : t.surface,
                        borderColor: isSelected
                          ? withAlpha(cat.color, 0.6)
                          : t.lineStrong,
                      },
                    ]}
                  >
                    <View
                      style={[
                        styles.categoryIconCircle,
                        { backgroundColor: withAlpha(cat.color, 0.2) },
                      ]}
                    >
                      <Ionicons name={cat.icon} size={18} color={cat.color} />
                    </View>
                    <Text
                      style={[
                        styles.categoryLabel,
                        { color: t.text, fontFamily: t.fonts.uiSemiBold },
                      ]}
                      numberOfLines={1}
                    >
                      {cat.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <Text
              style={[
                styles.subHeading,
                { color: t.text, fontFamily: t.fonts.uiBold, marginTop: 6 },
              ]}
            >
              {filterTab === 'Artists'
                ? 'Featured Artists'
                : filterTab === 'Albums'
                  ? 'Catalog Albums'
                  : filterTab === 'Playlists'
                    ? 'Curated Playlists'
                    : 'All Recordings'}
            </Text>

            {error && (
              <View style={styles.errorBanner}>
                <Ionicons name="alert-circle" size={16} color={t.danger} />
                <Text style={styles.errorText}>{error}</Text>
              </View>
            )}
          </View>
        }
        renderItem={({ item }) => {
          const isCurrent = player.currentTrack?.id === item.id;
          const isLoadingThis = playingSlug === item.slug;
          const fav = favoriteIds.has(item.id);
          const isDownloaded = downloaded.has(item.id);
          const isDownloading = downloading.has(item.id);
          const art = artworkUrl(item);

          const subtitleText =
            filterTab === 'Artists'
              ? `Artist · ${item.album ?? 'Nasheeds'}`
              : filterTab === 'Albums'
                ? `${item.album ?? 'Single'} · ${item.artist}`
                : `${item.artist}${item.album ? ` · ${item.album}` : ''}`;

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
                  {filterTab === 'Artists'
                    ? item.artist
                    : filterTab === 'Albums'
                      ? item.album || item.title
                      : item.title}
                </Text>
                <Text style={styles.subtitle} numberOfLines={1}>
                  {subtitleText}
                </Text>
              </View>

              <Text style={styles.duration}>{formatTime(item.durationSeconds)}</Text>

              {item.downloadAllowed && !item.id.startsWith('cat-') && (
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
            </Pressable>
          );
        }}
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
      paddingTop: 10,
      paddingBottom: 8,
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
    },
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
      height: 142,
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
