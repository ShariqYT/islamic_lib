/**
 * Online catalog — stream the IslamicLib library with your website
 * account. Signed-out visitors get a clear sign-in path; signed-in users
 * can search, browse trending, stream, and favorite.
 */
import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Image,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { palette, serif } from '../theme';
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
import { Artwork } from '../components/Artwork';

type Mode = 'trending' | 'search';

export function OnlineScreen({ onRequestSignIn }: { onRequestSignIn: () => void }) {
  const session = useSession();
  const player = usePlayer();
  const [mode, setMode] = useState<Mode>('trending');
  const [query, setQuery] = useState('');
  const [items, setItems] = useState<OnlineTrack[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [favoriteIds, setFavoriteIds] = useState<Set<string>>(new Set());
  const [playingSlug, setPlayingSlug] = useState<string | null>(null);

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

  const runSearch = useCallback(async (q: string) => {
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
  }, [loadTrending]);

  useEffect(() => {
    if (session.status !== 'loading') loadTrending();
    // refetch when the user signs in from the Account tab (screen stays mounted)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session.status, loadTrending]);

  // Refresh favorite state for the visible page when signed in.
  useEffect(() => {
    if (!session.signedIn || items.length === 0) return;
    let cancelled = false;
    Promise.all(items.slice(0, 30).map((t) => isFavorite(t.id).then((fav) => ({ id: t.id, fav }))))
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
          source: { type: 'remote', url },
          seed: `${track.id}|${track.title}`,
        });
      } catch (e: any) {
        setError(
          e?.status === 401 || e?.status === 403
            ? 'Sign in from the Account tab to stream.'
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
      <View style={styles.header}>
        <Text style={styles.overline}>STREAM</Text>
        <Text style={styles.title}>Online catalog</Text>
        <Text style={styles.subtitle}>Stream from IslamicLib — sign in with your website account.</Text>
      </View>

      {!session.signedIn && session.status !== 'loading' && (
        <Pressable style={styles.signinBanner} onPress={onRequestSignIn} accessibilityRole="button">
          <Ionicons name="person-circle-outline" size={20} color={palette.gold} />
          <Text style={styles.signinBannerText}>Sign in with your IslamicLib account to stream</Text>
          <Ionicons name="chevron-forward" size={18} color={palette.gold} />
        </Pressable>
      )}

      <View style={styles.searchRow}>
        <View style={styles.searchPill}>
          <Ionicons name="search" size={18} color={palette.accent} />
          <TextInput
            style={styles.searchInput}
            placeholder="Search nasheeds, artists, albums…"
            placeholderTextColor={palette.tertiary}
            value={query}
            onChangeText={setQuery}
            onSubmitEditing={() => runSearch(query)}
            returnKeyType="search"
            autoCorrect={false}
          />
          {query.length > 0 && (
            <Pressable onPress={() => { setQuery(''); loadTrending(); }} hitSlop={10}>
              <Ionicons name="close-circle" size={18} color={palette.muted} />
            </Pressable>
          )}
        </View>
        <Pressable style={styles.goButton} onPress={() => runSearch(query)} accessibilityLabel="Search">
          <Ionicons name="arrow-forward" size={20} color={palette.onAccent} />
        </Pressable>
      </View>

      <View style={styles.sectionRow}>
        <Text style={styles.sectionTitle}>{mode === 'trending' ? 'Trending now' : `Results for “${query.trim()}”`}</Text>
        {mode === 'search' && (
          <Pressable onPress={loadTrending}>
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
        <ActivityIndicator color={palette.accent} style={{ marginTop: 40 }} />
      ) : items.length === 0 ? (
        <View style={styles.empty}>
          <Ionicons name="compass-outline" size={52} color={palette.tertiary} />
          <Text style={styles.emptyTitle}>No results yet</Text>
          <Text style={styles.emptyDesc}>Try another search.</Text>
        </View>
      ) : (
        <FlatList
          data={items}
          keyExtractor={(t) => t.id}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          renderItem={({ item }) => {
            const art = artworkUrl(item);
            const fav = favoriteIds.has(item.id);
            return (
              <Pressable style={styles.row} onPress={() => playOnline(item)}>
                {art ? (
                  <Image source={{ uri: art }} style={styles.art} />
                ) : (
                  <Artwork seed={`${item.id}|${item.title}`} label={item.title} size={54} radius={12} />
                )}
                <View style={styles.meta}>
                  <Text style={styles.trackTitle} numberOfLines={1}>{item.title}</Text>
                  <Text style={styles.trackSub} numberOfLines={1}>
                    {item.artist}{item.albumTitle ? ` • ${item.albumTitle}` : ''} • {formatTime(item.durationSeconds)}
                  </Text>
                </View>
                {playingSlug === item.slug && <ActivityIndicator color={palette.accent} size="small" />}
                <Pressable onPress={() => toggleFavorite(item)} hitSlop={12} style={styles.star} accessibilityLabel={fav ? 'Remove favorite' : 'Add favorite'}>
                  <Ionicons name={fav ? 'star' : 'star-outline'} size={20} color={fav ? palette.gold : palette.tertiary} />
                </Pressable>
              </Pressable>
            );
          }}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: palette.base },
  header: { paddingHorizontal: 16, paddingTop: 12, paddingBottom: 10 },
  overline: { color: palette.tertiary, fontSize: 10, fontWeight: '800', letterSpacing: 1.8 },
  title: { color: palette.text, fontSize: 24, fontWeight: '700', fontFamily: serif, marginTop: 2 },
  subtitle: { color: palette.muted, fontSize: 12, marginTop: 3 },
  signinBanner: {
    marginHorizontal: 16,
    marginBottom: 10,
    height: 46,
    borderRadius: 12,
    backgroundColor: 'rgba(216,181,107,0.10)',
    borderWidth: 1,
    borderColor: 'rgba(216,181,107,0.35)',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    gap: 10,
  },
  signinBannerText: { flex: 1, color: palette.gold, fontSize: 12.5, fontWeight: '600' },
  searchRow: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, gap: 8 },
  searchPill: {
    flex: 1, height: 44, borderRadius: 22, backgroundColor: '#141F1B',
    borderWidth: 1, borderColor: palette.lineStrong,
    flexDirection: 'row', alignItems: 'center', paddingHorizontal: 13, gap: 10,
  },
  searchInput: { flex: 1, color: palette.text, fontSize: 13.5, paddingVertical: 0 },
  goButton: {
    width: 44, height: 44, borderRadius: 22, backgroundColor: palette.accent,
    alignItems: 'center', justifyContent: 'center',
  },
  sectionRow: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 16, paddingTop: 14, paddingBottom: 2,
  },
  sectionTitle: { color: palette.text, fontSize: 16, fontWeight: '700', fontFamily: serif, flex: 1, minWidth: 0 },
  link: { color: palette.accent, fontSize: 13, fontWeight: '700', paddingLeft: 12 },
  errorRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, paddingHorizontal: 16, paddingTop: 8 },
  errorText: { color: '#E5A0A0', fontSize: 12, flex: 1 },
  retryLink: { color: palette.accent, fontSize: 12.5, fontWeight: '700' },
  listContent: { paddingHorizontal: 10, paddingTop: 6, paddingBottom: 12 },
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 7, paddingHorizontal: 6, borderRadius: 14, gap: 12 },
  art: { width: 54, height: 54, borderRadius: 12, backgroundColor: palette.surface2 },
  meta: { flex: 1, minWidth: 0 },
  trackTitle: { color: palette.text, fontSize: 14.5, fontWeight: '600' },
  trackSub: { color: palette.muted, fontSize: 11.5, marginTop: 3 },
  star: { width: 38, alignItems: 'center' },
  empty: { alignItems: 'center', paddingTop: 56, gap: 6, paddingHorizontal: 32 },
  emptyTitle: { color: palette.text, fontSize: 18, fontWeight: '700', fontFamily: serif, marginTop: 10 },
  emptyDesc: { color: palette.muted, fontSize: 13, textAlign: 'center' },
});
