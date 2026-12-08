/**
 * Screen 3 — Home (Discover) from IslamicLib Player UI Showcase:
 * - Greeting header ("Assalamu Alaikum", user name, avatar/settings button)
 * - Search bar ("Search nasheeds, artists, or topics...")
 * - 2×2 Bento Quick-Access Grid:
 *     1. Your Nasheeds ("Continue listening")
 *     2. The Qur'an ("114 Surahs")
 *     3. Daily Practice ("Dhikr, Duas & More")
 *     4. Online Catalog ("Explore more")
 * - Trending Now section with See All, rich artwork rows, play button & menu
 */
import React, { useEffect, useMemo, useState } from 'react';
import {
  ActionSheetIOS,
  Alert,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { LinearGradient } from 'expo-linear-gradient';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNotchSafePadding } from '../theme/safeArea';
import { useTheme } from '../theme/ThemeContext';
import { mix, withAlpha } from '../theme/tokens';
import { useSession } from '../auth/SessionContext';
import { usePlayer, type PlayerTrack } from '../player/PlayerContext';
import { useFavorites } from '../favorites';
import { formatTime, getTrending, type OnlineTrack } from '../api';
import { Artwork } from '../components/Artwork';

const formatDuration = (ms: number) => formatTime(Math.max(0, ms / 1000));

const SHOWCASE_TRENDING: PlayerTrack[] = [
  {
    id: 'showcase-nidaa',
    title: 'Nidaa (نشيدة جديدة)',
    artist: 'Rijal Al Fajr',
    durationMs: 232000,
    source: { type: 'local', uri: '' },
    seed: 'nidaa|Rijal Al Fajr',
  },
  {
    id: 'showcase-soldier',
    title: 'Soldier of Allah',
    artist: 'Muhammad Al Muqit',
    durationMs: 266000,
    source: { type: 'local', uri: '' },
    seed: 'soldier|Muhammad Al Muqit',
  },
  {
    id: 'showcase-fiya',
    title: 'Fiya Hubban Nasheed',
    artist: 'Ahmed al Muqit',
    durationMs: 219000,
    source: { type: 'local', uri: '' },
    seed: 'fiya|Ahmed al Muqit',
  },
  {
    id: 'showcase-mydunya',
    title: 'My Dunya',
    artist: 'Abdullah Al Rifai',
    durationMs: 319000,
    source: { type: 'local', uri: '' },
    seed: 'mydunya|Abdullah Al Rifai',
  },
  {
    id: 'showcase-assubhu',
    title: '04 Assubhu Bada',
    artist: "Al-Mu'allim Ensemble",
    durationMs: 215000,
    source: { type: 'local', uri: '' },
    seed: 'assubhu|Al-Muallim',
  },
];

export function HomeScreen({
  onNavigate,
  onOpenSettings,
  onOpenPalette,
  onOpenReport,
}: {
  onNavigate: (route: string) => void;
  onOpenSettings: () => void;
  onOpenPalette: () => void;
  onOpenReport?: () => void;
}) {
  const t = useTheme();
  const notch = useNotchSafePadding();
  const session = useSession();
  const player = usePlayer();
  const { isFavorite, toggleFavorite } = useFavorites();
  const [search, setSearch] = useState('');
  const [onlineTrending, setOnlineTrending] = useState<PlayerTrack[]>([]);

  useEffect(() => {
    let cancelled = false;
    getTrending()
      .then((page) => {
        if (cancelled || !page.items?.length) return;
        const mapped: PlayerTrack[] = page.items.slice(0, 6).map((item: OnlineTrack) => ({
          id: item.id,
          title: item.title,
          artist: item.artist,
          durationMs: Math.round((item.durationSeconds ?? 210) * 1000),
          source: { type: 'remote', slug: item.slug },
          seed: `${item.id}|${item.title}`,
          onlineId: item.id,
          onlineSlug: item.slug,
        }));
        setOnlineTrending(mapped);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  // Pre-seed the MiniPlayer on first mount if the queue is empty so the bottom
  // MiniPlayer is immediately ready like Screen 3 of the showcase.
  useEffect(() => {
    if (player.queue.length === 0 && Platform.OS === 'web') {
      player.playQueue(SHOWCASE_TRENDING, 0);
      player.pause();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const trendingList = useMemo(() => {
    const base = onlineTrending.length > 0 ? onlineTrending : SHOWCASE_TRENDING;
    const q = search.trim().toLowerCase();
    if (!q) return base;
    return base.filter(
      (tr) =>
        tr.title.toLowerCase().includes(q) ||
        tr.artist.toLowerCase().includes(q),
    );
  }, [onlineTrending, search]);

  // BUG: this used to fall back to the author's own name, so every fresh install
  // greeted the user as "Mohammad Shariq" whether or not anyone was signed in.
  // Signed in -> real display name; otherwise a neutral greeting.
  const signedIn = session.status === 'signedIn';
  const userName = signedIn ? session.profile?.name || session.profile?.email || 'Listener' : null;
  const initials = (userName ?? 'IL')
    .split(/\s+/)
    .map((p: string) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const openTrackMenu = (track: PlayerTrack, index: number) => {
    const fav = isFavorite(track.id);
    const options = [
      'Play now',
      'Add to queue',
      fav ? 'Remove from favorites' : 'Add to favorites',
      'Cancel',
    ];
    if (Platform.OS === 'ios') {
      ActionSheetIOS.showActionSheetWithOptions(
        { options, cancelButtonIndex: 3, title: track.title },
        (i) => {
          if (i === 0) player.playQueue(trendingList, index);
          if (i === 1) player.addToQueue(track);
          if (i === 2) toggleFavorite(track.id);
        },
      );
    } else {
      Alert.alert(track.title, track.artist, [
        { text: 'Play Now', onPress: () => player.playQueue(trendingList, index) },
        { text: 'Add to Queue', onPress: () => player.addToQueue(track) },
        {
          text: fav ? 'Remove Favorite' : 'Add to Favorites',
          onPress: () => toggleFavorite(track.id),
        },
        { text: 'Cancel', style: 'cancel' },
      ]);
    }
  };

  return (
    <SafeAreaView
      style={[ styles.safe, { paddingTop: notch.top } ]}
      edges={['left', 'right']}
    >
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Greeting Header */}
        <View style={styles.headerRow}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.greetingOverline, { color: t.text2, fontFamily: t.fonts.ui }]}>
              Assalamu Alaikum
            </Text>
            <Text
              style={[styles.greetingName, { color: t.text, fontFamily: t.fonts.uiBold }]}
              numberOfLines={1}
            >
              {userName ?? 'Welcome'}
            </Text>
          </View>

          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            {onOpenReport && (
              <Pressable
                onPress={onOpenReport}
                style={({ pressed }) => [
                  {
                    width: 40,
                    height: 40,
                    borderRadius: 14,
                    overflow: 'hidden',
                    borderWidth: 1,
                    borderColor: t.lineStrong,
                    backgroundColor: t.surface,
                    alignItems: 'center',
                    justifyContent: 'center',
                  },
                  pressed && { opacity: 0.78 },
                ]}
                accessibilityLabel="Report a bug or suggestion"
              >
                <Ionicons name="bug-outline" size={18} color={t.text2} />
              </Pressable>
            )}

            <Pressable
              onPress={onOpenSettings}
              style={({ pressed }) => [
                styles.avatarBtn,
                {
                  borderColor: withAlpha(t.accent, 0.6),
                  backgroundColor: withAlpha(t.accent, 0.2),
                },
                pressed && { opacity: 0.8 },
              ]}
              accessibilityLabel="Open settings and profile"
            >
              <LinearGradient
                colors={[t.accent, mix(t.accent, '#3b0764', 0.45)]}
                style={styles.avatarGrad}
              >
                <Text style={[styles.avatarInitials, { fontFamily: t.fonts.uiBold }]}>
                  {initials}
                </Text>
              </LinearGradient>
            </Pressable>
          </View>
        </View>

        {/* Search Bar */}
        <View
          style={[
            styles.searchBox,
            {
              backgroundColor: t.surface,
              borderColor: t.lineStrong,
            },
          ]}
        >
          <Ionicons name="search" size={17} color={t.text3} />
          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder="Search nasheeds, artists, or topics..."
            placeholderTextColor={t.text3}
            style={[styles.searchInput, { color: t.text, fontFamily: t.fonts.ui }]}
          />
          {search.length > 0 ? (
            <Pressable onPress={() => setSearch('')} hitSlop={8}>
              <Ionicons name="close-circle" size={17} color={t.text3} />
            </Pressable>
          ) : (
            <Pressable onPress={onOpenPalette} hitSlop={8} accessibilityLabel="Command palette">
              <Ionicons name="options-outline" size={17} color={t.text3} />
            </Pressable>
          )}
        </View>

        {/* 2x2 Bento Quick-Access Grid (Screen 3) */}
        <View style={styles.bentoGrid}>
          {/* 1. Your Nasheeds */}
          <Pressable
            onPress={() => onNavigate('Library')}
            style={({ pressed }) => [
              styles.bentoTile,
              pressed && { opacity: 0.88, transform: [{ scale: 0.98 }] },
            ]}
          >
            <LinearGradient
              colors={[withAlpha('#8b5cf6', 0.36), withAlpha('#4c1d95', 0.55)]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={[
                styles.bentoGrad,
                { borderColor: withAlpha('#a855f7', 0.42) },
              ]}
            >
              <View style={[styles.bentoIconWrap, { backgroundColor: 'rgba(168, 85, 247, 0.28)' }]}>
                <Ionicons name="musical-notes" size={19} color="#d8b4fe" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.bentoTitle, { color: t.text, fontFamily: t.fonts.uiBold }]}>
                  Your Nasheeds
                </Text>
                <Text style={[styles.bentoSub, { color: t.text2, fontFamily: t.fonts.ui }]} numberOfLines={1}>
                  Continue listening
                </Text>
              </View>
            </LinearGradient>
          </Pressable>

          {/* 2. The Qur'an */}
          <Pressable
            onPress={() => onNavigate("Qur'an")}
            style={({ pressed }) => [
              styles.bentoTile,
              pressed && { opacity: 0.88, transform: [{ scale: 0.98 }] },
            ]}
          >
            <LinearGradient
              colors={[withAlpha('#0ea5e9', 0.34), withAlpha('#1e3a8a', 0.55)]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={[
                styles.bentoGrad,
                { borderColor: withAlpha('#38bdf8', 0.4) },
              ]}
            >
              <View style={[styles.bentoIconWrap, { backgroundColor: 'rgba(56, 189, 248, 0.25)' }]}>
                <Ionicons name="book" size={18} color="#7dd3fc" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.bentoTitle, { color: t.text, fontFamily: t.fonts.uiBold }]}>
                  The Qur&apos;an
                </Text>
                <Text style={[styles.bentoSub, { color: t.text2, fontFamily: t.fonts.ui }]} numberOfLines={1}>
                  114 Surahs
                </Text>
              </View>
            </LinearGradient>
          </Pressable>

          {/* 3. Daily Practice */}
          <Pressable
            onPress={() => onNavigate('Practice')}
            style={({ pressed }) => [
              styles.bentoTile,
              pressed && { opacity: 0.88, transform: [{ scale: 0.98 }] },
            ]}
          >
            <LinearGradient
              colors={[withAlpha('#ec4899', 0.34), withAlpha('#701a75', 0.55)]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={[
                styles.bentoGrad,
                { borderColor: withAlpha('#f472b6', 0.42) },
              ]}
            >
              <View style={[styles.bentoIconWrap, { backgroundColor: 'rgba(244, 114, 182, 0.26)' }]}>
                <Ionicons name="flame" size={19} color="#f9a8d4" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.bentoTitle, { color: t.text, fontFamily: t.fonts.uiBold }]}>
                  Daily Practice
                </Text>
                <Text style={[styles.bentoSub, { color: t.text2, fontFamily: t.fonts.ui }]} numberOfLines={1}>
                  Dhikr, Duas &amp; More
                </Text>
              </View>
            </LinearGradient>
          </Pressable>

          {/* 4. Online Catalog */}
          <Pressable
            onPress={() => onNavigate('Browse')}
            style={({ pressed }) => [
              styles.bentoTile,
              pressed && { opacity: 0.88, transform: [{ scale: 0.98 }] },
            ]}
          >
            <LinearGradient
              colors={[withAlpha('#6366f1', 0.36), withAlpha('#312e81', 0.55)]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={[
                styles.bentoGrad,
                { borderColor: withAlpha('#818cf8', 0.42) },
              ]}
            >
              <View style={[styles.bentoIconWrap, { backgroundColor: 'rgba(129, 140, 248, 0.26)' }]}>
                <Ionicons name="compass" size={19} color="#a5b4fc" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.bentoTitle, { color: t.text, fontFamily: t.fonts.uiBold }]}>
                  Online Catalog
                </Text>
                <Text style={[styles.bentoSub, { color: t.text2, fontFamily: t.fonts.ui }]} numberOfLines={1}>
                  Explore more
                </Text>
              </View>
            </LinearGradient>
          </Pressable>
        </View>

        {/* Trending Now Section */}
        <View style={styles.sectionHeader}>
          <Text style={[styles.sectionTitle, { color: t.text, fontFamily: t.fonts.uiBold }]}>
            Trending Now
          </Text>
          <Pressable onPress={() => onNavigate('Browse')} hitSlop={8}>
            <Text style={[styles.seeAllText, { color: t.accent, fontFamily: t.fonts.uiSemiBold }]}>
              See All
            </Text>
          </Pressable>
        </View>

        <View style={styles.trendingList}>
          {trendingList.map((item, idx) => {
            const active = player.currentTrack?.id === item.id;
            return (
              <Pressable
                key={item.id}
                onPress={() => player.playQueue(trendingList, idx)}
                style={({ pressed }) => [
                  styles.trendingRow,
                  {
                    backgroundColor: active ? t.accentSoft12 : t.surface,
                    borderColor: active ? withAlpha(t.accent, 0.45) : t.line,
                  },
                  pressed && { opacity: 0.88 },
                ]}
              >
                <Artwork seed={item.seed} label={item.title} size={50} radius={12} />
                <View style={styles.trendingMeta}>
                  <Text
                    style={[
                      styles.trendingTitle,
                      { color: active ? t.accent : t.text, fontFamily: t.fonts.uiSemiBold },
                    ]}
                    numberOfLines={1}
                  >
                    {item.title}
                  </Text>
                  <Text
                    style={[styles.trendingSub, { color: t.text2, fontFamily: t.fonts.ui }]}
                    numberOfLines={1}
                  >
                    {item.artist} · {formatDuration(item.durationMs / 1000)}
                  </Text>
                </View>

                <Pressable
                  onPress={() => player.playQueue(trendingList, idx)}
                  style={[
                    styles.trendingPlayBtn,
                    { backgroundColor: active ? t.accent : withAlpha(t.text, 0.1) },
                  ]}
                  hitSlop={6}
                >
                  <Ionicons
                    name={active && player.isPlaying ? 'pause' : 'play'}
                    size={15}
                    color={active ? '#ffffff' : t.text}
                    style={!(active && player.isPlaying) ? { marginLeft: 1.5 } : undefined}
                  />
                </Pressable>

                <Pressable
                  onPress={() => openTrackMenu(item, idx)}
                  hitSlop={8}
                  style={styles.moreBtn}
                >
                  <Ionicons name="ellipsis-vertical" size={16} color={t.text3} />
                </Pressable>
              </Pressable>
            );
          })}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 28,
    gap: 16,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  greetingOverline: {
    fontSize: 12.5,
    marginBottom: 2,
  },
  greetingName: {
    fontSize: 21,
    letterSpacing: -0.3,
  },
  avatarBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    borderWidth: 1.5,
    padding: 2,
  },
  avatarGrad: {
    flex: 1,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitials: {
    color: '#ffffff',
    fontSize: 13.5,
  },
  searchBox: {
    height: 44,
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 13,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
  },
  searchInput: {
    flex: 1,
    fontSize: 13.5,
    paddingVertical: 0,
  },
  bentoGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  bentoTile: {
    width: '48.4%',
    flexGrow: 1,
    minWidth: 150,
  },
  bentoGrad: {
    borderRadius: 16,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  bentoIconWrap: {
    width: 38,
    height: 38,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bentoTitle: {
    fontSize: 13.5,
    marginBottom: 2,
  },
  bentoSub: {
    fontSize: 11,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 4,
  },
  sectionTitle: {
    fontSize: 16.5,
    letterSpacing: -0.2,
  },
  seeAllText: {
    fontSize: 12.5,
  },
  trendingList: {
    gap: 9,
  },
  trendingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 9,
    borderRadius: 14,
    borderWidth: 1,
    gap: 11,
  },
  trendingMeta: {
    flex: 1,
    gap: 3,
  },
  trendingTitle: {
    fontSize: 14,
  },
  trendingSub: {
    fontSize: 11.5,
  },
  trendingPlayBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  moreBtn: {
    paddingHorizontal: 4,
    paddingVertical: 6,
  },
});
