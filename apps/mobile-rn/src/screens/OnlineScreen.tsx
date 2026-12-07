/**
 * Online catalog — stream the IslamicLib library with your website
 * account. Desktop canvas idiom: meta bar, accent sign-in banner when
 * signed out, desktop search field, track rows with current-row fill.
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
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme } from '../theme/ThemeContext';
import { withAlpha } from '../theme/tokens';
import {
  artworkUrl,
  formatTime,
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
import { SearchField, SectionHeader, IconBtn } from '../components/ui';

type Mode = 'trending' | 'search';

export function OnlineScreen({ onRequestSignIn }: { onRequestSignIn: () => void }) {
  const t = useTheme();
  const styles = useMemo(() => createStyles(t), [t]);
  const session = useSession();
  const player = usePlayer();
  const [mode, setMode] = useState<Mode>('trending');
  const [query, setQuery] = useState('');
  const [items, setItems] = useState<OnlineTrack[]>([]);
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
    try {
      const page = await getTrending(30);
      setItems(page.items);
      setMode('trending');
    } catch (e: any) {
      const status = typeof e?.status === 'number' ? ` (HTTP ${e.status})` : '';
      setError(`${e?.message ?? 'Could not load the catalog. Check your connection.'}${status}`);
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, []);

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
        setItems(page.items);
        setMode('search');
      } catch (e: any) {
        setError(e?.message ?? 'The search failed. Check your connection.');
        setItems([]);
      } finally {
        setLoading(false);
      }
    },
    [loadTrending],
  );

  useEffect(() => {
    if (session.status !== 'loading') loadTrending();
    // refetch when the user signs in from the Settings tab (screen stays mounted)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session.status, loadTrending]);

  // Refresh favorite state for the visible page when signed in.
  useEffect(() => {
    if (!session.signedIn || items.length === 0) return;
    let cancelled = false;
    Promise.all(items.slice(0, 30).map((tr) => isFavorite(tr.id).then((fav) => ({ id: tr.id, fav }))))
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
          onlineId: track.id,
          onlineSlug: track.slug,
        });
      } catch (e: any) {
        setError(
          e?.status === 401 || e?.status === 403
            ? 'Sign in from the Settings tab to stream.'
            : e?.message ?? 'This recording could not be played.',
        );
      } finally {
        setPlayingSlug(null);
      }
    },
    [session.signedIn, onRequestSignIn, player],
  );

  const toggleFavorite = useCallback(
    async (track: OnlineTrack) => {
      if (!session.signedIn) {
        onRequestSignIn();
        return;
      }
      const now = !favoriteIds.has(track.id);
      // optimistic
      setFavoriteIds((prev) => {
        const next = new Set(prev);
        if (now) next.add(track.id);
        else next.delete(track.id);
        return next;
      });
      const ok = await setFavorite(track.id, now);
      if (!ok) {
        setFavoriteIds((prev) => {
          const next = new Set(prev);
          if (now) next.delete(track.id);
          else next.add(track.id);
          return next;
        });
      }
    },
    [session.signedIn, favoriteIds, onRequestSignIn],
  );

  return (
    <SafeAreaView style={styles.root} edges={['top']}>
      <SectionHeader
        overline="STREAM"
        title="Online catalog"
        action={
          <IconBtn
            name="refresh"
            onPress={mode === 'trending' ? loadTrending : () => runSearch(query)}
            accessibilityLabel="Refresh"
          />
        }
      />

      {!session.signedIn && session.status !== 'loading' && (
        <Pressable
          style={({ pressed }) => [styles.signinBanner, pressed && { opacity: 0.9 }]}
          onPress={onRequestSignIn}
          accessibilityRole="button"
        >
          <View style={styles.signinIcon}>
            <Ionicons name="person" size={17} color="#0e0e11" />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.signinBannerTitle}>Sign in to stream</Text>
            <Text style={styles.signinBannerSub}>Use your IslamicLib website account.</Text>
          </View>
          <Ionicons name="chevron-forward" size={17} color={t.accent} />
        </Pressable>
      )}

      <View style={styles.searchRow}>
        <View style={{ flex: 1 }}>
          <SearchField
            value={query}
            onChangeText={setQuery}
            placeholder="Search nasheeds, artists, albums…"
            onSubmitEditing={() => runSearch(query)}
          />
        </View>
        <Pressable style={styles.goButton} onPress={() => runSearch(query)} accessibilityLabel="Search">
          <Ionicons name="arrow-forward" size={19} color="#0e0e11" />
        </Pressable>
      </View>

      <View style={styles.sectionRow}>
        <Text style={styles.sectionTitle}>
          {mode === 'trending' ? 'Trending now' : `Results for “${query.trim()}”`}
        </Text>
        {mode === 'search' && (
          <Pressable onPress={loadTrending} hitSlop={8}>
            <Text style={styles.link}>Explore</Text>
          </Pressable>
        )}
      </View>

      {error && (
        <View style={styles.errorRow}>
          <Text style={styles.errorText}>{error}</Text>
          <Pressable onPress={() => (mode === 'trending' ? loadTrending() : runSearch(query))} hitSlop={10} accessibilityLabel="Retry">
            <Text style={styles.retryLink}>Retry</Text>
          </Pressable>
        </View>
      )}

      {loading ? (
        <ActivityIndicator color={t.accent} style={{ marginTop: 40 }} />
      ) : items.length === 0 && error ? (
        // The error banner above already explains what happened — don't
        // double up with a "no results" illustration.
        <View style={styles.errorFill}>
          <Ionicons name="cloud-offline-outline" size={30} color={t.text3} />
          <Text style={styles.errorHint}>The catalog is unreachable right now.</Text>
        </View>
      ) : items.length === 0 ? (
        <View style={styles.empty}>
          <View style={styles.emptyArt}>
            <Ionicons name="compass-outline" size={28} color={t.accent} />
          </View>
          <Text style={styles.emptyTitle}>No results yet</Text>
          <Text style={styles.emptyDesc}>Try another search.</Text>
        </View>
      ) : (
        <FlatList
          data={items}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          removeClippedSubviews
          initialNumToRender={8}
          maxToRenderPerBatch={8}
          windowSize={7}
          updateCellsBatchingPeriod={50}
          getItemLayout={(_, index) => ({ length: 64, offset: 64 * index, index })}
          renderItem={({ item }) => {
            const art = artworkUrl(item);
            const fav = favoriteIds.has(item.id);
            const current = player.currentTrack?.id === item.id;
            return (
              <Pressable
                style={({ pressed }) => [styles.row, current && styles.currentRow, pressed && !current && styles.pressed]}
                onPress={() => playOnline(item)}
                accessibilityRole="button"
              >
                {art ? (
                  <Image
                    source={{ uri: art }}
                    style={styles.art}
                    contentFit="cover"
                    cachePolicy="memory-disk"
                    transition={120}
                  />
                ) : (
                  <Artwork seed={`${item.id}|${item.title}`} label={item.title} size={50} radius={10} />
                )}
                <View style={styles.meta}>
                  <Text style={[styles.trackTitle, current && { color: t.accent }]} numberOfLines={1}>
                    {item.title}
                  </Text>
                  <Text style={styles.trackSub} numberOfLines={1}>
                    {item.artist}
                    {item.albumTitle ? ` • ${item.albumTitle}` : ''} • {formatTime(item.durationSeconds)}
                  </Text>
                </View>
                {playingSlug === item.slug && <ActivityIndicator color={t.accent} size="small" />}
                {session.signedIn && item.downloadAllowed && (
                  <Pressable
                    onPress={() => void toggleDownload(item)}
                    hitSlop={12}
                    style={styles.star}
                    accessibilityLabel={
                      downloaded.has(item.id) ? 'Remove offline download' : 'Download for offline listening'
                    }
                    disabled={downloading.has(item.id)}
                  >
                    {downloading.has(item.id) ? (
                      <ActivityIndicator color={t.accent} size="small" />
                    ) : (
                      <Ionicons
                        name={downloaded.has(item.id) ? 'checkmark-circle' : 'cloud-download-outline'}
                        size={19}
                        color={downloaded.has(item.id) ? t.accent : t.text3}
                      />
                    )}
                  </Pressable>
                )}
                <Pressable
                  onPress={() => toggleFavorite(item)}
                  hitSlop={12}
                  style={styles.star}
                  accessibilityLabel={fav ? 'Remove favorite' : 'Add favorite'}
                >
                  <Ionicons name={fav ? 'star' : 'star-outline'} size={18} color={fav ? t.accent : t.text3} />
                </Pressable>
              </Pressable>
            );
          }}
        />
      )}
    </SafeAreaView>
  );
}

const createStyles = (t: ReturnType<typeof useTheme>) =>
  StyleSheet.create({
    root: { flex: 1, backgroundColor: 'transparent' },
    signinBanner: {
      marginHorizontal: 16,
      marginBottom: 10,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: withAlpha(t.accent, 0.38),
      backgroundColor: t.accentSoft12,
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 12,
      paddingVertical: 10,
      gap: 11,
    },
    signinIcon: {
      width: 34,
      height: 34,
      borderRadius: 17,
      backgroundColor: t.accent,
      alignItems: 'center',
      justifyContent: 'center',
    },
    signinBannerTitle: {
      color: t.text,
      fontSize: 12.5,
      fontFamily: t.fonts.uiSemiBold,
    },
    signinBannerSub: {
      color: t.text2,
      fontSize: 11,
      marginTop: 1,
    },
    searchRow: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 16,
      gap: 8,
    },
    goButton: {
      width: 40,
      height: 40,
      borderRadius: 12,
      backgroundColor: t.accent,
      alignItems: 'center',
      justifyContent: 'center',
    },
    sectionRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: 16,
      paddingTop: 14,
      paddingBottom: 4,
    },
    sectionTitle: {
      color: t.text,
      fontSize: 15,
      fontFamily: t.fonts.uiBold,
      letterSpacing: -0.3,
      flex: 1,
      minWidth: 0,
    },
    link: {
      color: t.accent,
      fontSize: 12.5,
      fontFamily: t.fonts.uiSemiBold,
      paddingLeft: 12,
    },
    errorRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 12,
      paddingHorizontal: 16,
      paddingTop: 6,
    },
    errorText: { color: t.danger, fontSize: 11.5, flex: 1, lineHeight: 16 },
    retryLink: { color: t.accent, fontSize: 12.5, fontFamily: t.fonts.uiSemiBold },
    listContent: { paddingHorizontal: 8, paddingTop: 4, paddingBottom: 14 },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingVertical: 6,
      paddingHorizontal: 8,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: 'transparent',
      gap: 12,
    },
    currentRow: {
      backgroundColor: t.accentSoft12,
      borderColor: withAlpha(t.accent, 0.32),
    },
    pressed: {
      backgroundColor: withAlpha(t.text, 0.05),
    },
    art: {
      width: 50,
      height: 50,
      borderRadius: 10,
      backgroundColor: t.surface2,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: t.lineStrong,
    },
    meta: { flex: 1, minWidth: 0 },
    trackTitle: {
      color: t.text,
      fontSize: 13.5,
      fontFamily: t.fonts.uiSemiBold,
      letterSpacing: -0.1,
    },
    trackSub: { color: t.text2, fontSize: 11, marginTop: 2 },
    star: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
    errorFill: {
      alignItems: 'center',
      justifyContent: 'center',
      paddingTop: 72,
      gap: 12,
    },
    errorHint: {
      color: t.text3,
      fontSize: 12,
      fontFamily: t.fonts.uiMedium,
    },
    empty: { alignItems: 'center', paddingTop: 52, gap: 6, paddingHorizontal: 32 },
    emptyArt: {
      width: 62,
      height: 62,
      borderRadius: 31,
      backgroundColor: t.accentSoft12,
      borderWidth: 1,
      borderColor: t.accentSoft20,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: 6,
    },
    emptyTitle: { color: t.text, fontSize: 17, fontFamily: t.fonts.uiBold, letterSpacing: -0.3 },
    emptyDesc: { color: t.text2, fontSize: 12.5, textAlign: 'center' },
  });
