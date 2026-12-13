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
  Animated,
  Easing,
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
import { useTheme, useThemeActions } from '../theme/ThemeContext';
import { useReducedMotion } from '../accessibility/useReducedMotion';
import { hexToRgb, mix, withAlpha } from '../theme/tokens';
import { useSession } from '../auth/SessionContext';
import { usePlayer, type PlayerTrack } from '../player/PlayerContext';
import { useFavorites } from '../favorites';
import { artworkUrl, formatTime, getTrending, type OnlineTrack } from '../api';
import { Artwork } from '../components/Artwork';

const formatDuration = (ms: number) => formatTime(Math.max(0, ms / 1000));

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
  const reducedMotion = useReducedMotion();
  const { powerMode } = useThemeActions();
  const [heroReveal] = useState(() => new Animated.Value(1));
  useEffect(() => {
    if (reducedMotion || powerMode === 'power-saver') { heroReveal.setValue(1); return; }
    heroReveal.setValue(0);
    const animation = Animated.timing(heroReveal, { toValue: 1, duration: 360, easing: Easing.out(Easing.cubic), useNativeDriver: true });
    animation.start();
    return () => animation.stop();
  }, [heroReveal, reducedMotion, powerMode]);
  const session = useSession();
  const player = usePlayer();
  const { isFavorite, toggleFavorite } = useFavorites();
  const [search, setSearch] = useState('');
  const [onlineTrending, setOnlineTrending] = useState<PlayerTrack[]>([]);
  const [trendingStatus, setTrendingStatus] = useState<'loading' | 'ready' | 'error'>('loading');

  useEffect(() => {
    let cancelled = false;
    getTrending()
      .then((page) => {
        if (cancelled) return;
        const mapped: PlayerTrack[] = page.items.slice(0, 6).map((item: OnlineTrack) => ({
          id: item.id,
          title: item.title,
          artist: item.artist,
          durationMs: Math.round((item.durationSeconds ?? 0) * 1000),
          source: { type: 'remote', slug: item.slug },
          seed: `${item.id}|${item.title}`,
          artworkUrl: artworkUrl(item),
          onlineId: item.id,
          onlineSlug: item.slug,
        }));
        setOnlineTrending(mapped);
        setTrendingStatus('ready');
      })
      .catch(() => { if (!cancelled) setTrendingStatus('error'); });
    return () => {
      cancelled = true;
    };
  }, []);

  const trendingList = useMemo(() => {
    const base = onlineTrending;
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
  const [r, g, b] = hexToRgb(t.accent).map((v) => {
    const c = v / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  const onAccent = 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.179 ? '#111111' : '#ffffff';


  const openTrackMenu = (track: PlayerTrack) => {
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
          if (i === 0) player.playTrack(track);
          if (i === 1) player.addToQueue(track);
          if (i === 2) toggleFavorite(track.id);
        },
      );
    } else {
      Alert.alert(track.title, track.artist, [
        { text: 'Play Now', onPress: () => player.playTrack(track) },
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
        <View style={styles.headerRow}>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={[styles.wordmark, { color: t.text, fontFamily: t.fonts.uiBold }]}>IslamicLib</Text>
            <Text style={[styles.headerCaption, { color: t.text2, fontFamily: t.fonts.ui }]}>Your listening &amp; worship space</Text>
          </View>
          {onOpenReport ? <Pressable onPress={onOpenReport} accessibilityRole="button" accessibilityLabel="Report a bug or suggestion"
            style={({ pressed }) => [styles.headerButton, { borderColor: t.line, backgroundColor: t.surface, opacity: pressed ? 0.7 : 1 }]}>
            <Ionicons name="chatbubble-ellipses-outline" size={19} color={t.text2} />
          </Pressable> : null}
          <Pressable onPress={onOpenSettings} accessibilityRole="button" accessibilityLabel="Open settings and profile"
            style={({ pressed }) => [styles.headerButton, { borderColor: t.line, backgroundColor: t.surface, opacity: pressed ? 0.7 : 1 }]}>
            <Ionicons name="settings-outline" size={20} color={t.text} />
          </Pressable>
        </View>

        <Animated.View style={{ opacity: heroReveal, transform: [{ translateY: heroReveal.interpolate({ inputRange: [0, 1], outputRange: [10, 0] }) }] }}>
        <LinearGradient colors={[mix(t.surface2, t.accent, 0.17), t.surface, t.bgElev]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
          style={[styles.hero, { borderColor: withAlpha(t.accent, 0.28) }]}>
          <View style={[styles.heroOrb, { borderColor: withAlpha(t.accent, 0.16) }]} pointerEvents="none" />
          <Text style={[styles.heroEyebrow, { color: t.accent, fontFamily: t.fonts.uiBold }]}>ASSALAMU ALAIKUM</Text>
          <Text accessibilityRole="header" style={[styles.heroTitle, { color: t.text, fontFamily: t.fonts.uiBold }]}>
            {userName ? `Welcome back,\n${userName}` : 'A little space\nfor your day.'}
          </Text>
          <Text style={[styles.heroDescription, { color: t.text2, fontFamily: t.fonts.ui }]}>
            Listen, reflect and return to what matters.
          </Text>
          <Pressable accessibilityRole="button" onPress={() => player.currentTrack ? player.setExpanded(true) : onNavigate('Browse')}
            style={({ pressed }) => [styles.heroAction, { backgroundColor: t.accent, opacity: pressed ? 0.75 : 1 }]}>
            <Ionicons name={player.currentTrack ? 'play' : 'compass-outline'} size={17} color={onAccent} />
            <Text style={[styles.heroActionText, { color: onAccent, fontFamily: t.fonts.uiBold }]}>{player.currentTrack ? 'Continue listening' : 'Explore recordings'}</Text>
            <Ionicons name="arrow-forward" size={16} color={onAccent} />
          </Pressable>
        </LinearGradient>
        </Animated.View>

        <View style={styles.sectionHeader}>
          <View>
            <Text style={[styles.sectionEyebrow, { color: t.accent, fontFamily: t.fonts.uiBold }]}>YOUR SPACE</Text>
            <Text accessibilityRole="header" style={[styles.sectionTitle, { color: t.text, fontFamily: t.fonts.uiBold }]}>Where to next?</Text>
          </View>
          <Pressable onPress={onOpenPalette} accessibilityRole="button" accessibilityLabel="Open quick actions" hitSlop={8}
            style={[styles.quickAction, { borderColor: t.line, backgroundColor: t.surface }]}>
            <Ionicons name="search-outline" size={18} color={t.text} />
          </Pressable>
        </View>
        <View style={[styles.destinationList, { borderColor: t.line, backgroundColor: t.surface }]}>
          {([
            { route: 'Library', title: 'Your library', detail: 'Imports, downloads and favorites', icon: 'musical-notes-outline' },
            { route: 'Browse', title: 'Discover', detail: 'Explore the online catalog', icon: 'compass-outline' },
            { route: "Qur'an", title: "Qur'an", detail: 'Read and listen', icon: 'book-outline' },
            { route: 'Practice', title: 'Daily practice', detail: 'Prayer, dhikr and duas', icon: 'moon-outline' },
          ] as const).map((item, index) => (
            <Pressable key={item.route} accessibilityRole="button" accessibilityLabel={`${item.title}, ${item.detail}`} onPress={() => onNavigate(item.route)}
              style={({ pressed }) => [styles.destinationRow, index > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: t.line }, pressed && { backgroundColor: t.accentSoft12 }]}>
              <View style={[styles.destinationIcon, { backgroundColor: t.accentSoft12 }]}><Ionicons name={item.icon} size={20} color={t.accent} /></View>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={[styles.destinationTitle, { color: t.text, fontFamily: t.fonts.uiBold }]}>{item.title}</Text>
                <Text style={[styles.destinationDetail, { color: t.text2, fontFamily: t.fonts.ui }]} numberOfLines={1}>{item.detail}</Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={t.text3} />
            </Pressable>
          ))}
        </View>

        <View style={[styles.searchBox, { backgroundColor: t.surface, borderColor: t.line }]}>
          <Ionicons name="search" size={17} color={t.text3} />
          <TextInput value={search} onChangeText={setSearch} placeholder="Filter trending recordings..." placeholderTextColor={t.text3}
            accessibilityLabel="Filter trending recordings" style={[styles.searchInput, { color: t.text, fontFamily: t.fonts.ui }]} />
          {search.length > 0 ? <Pressable onPress={() => setSearch('')} hitSlop={8} accessibilityRole="button" accessibilityLabel="Clear filter">
            <Ionicons name="close-circle" size={18} color={t.text3} /></Pressable> : null}
        </View>

        {/* Trending Now Section */}
        <View style={styles.sectionHeader}>
          <View>
            <Text style={[styles.sectionEyebrow, { color: t.accent, fontFamily: t.fonts.uiBold }]}>DISCOVER</Text>
            <Text accessibilityRole="header" style={[styles.sectionTitle, { color: t.text, fontFamily: t.fonts.uiBold }]}>Trending now</Text>
          </View>
          <Pressable onPress={() => onNavigate('Browse')} hitSlop={8}>
            <Text style={[styles.seeAllText, { color: t.accent, fontFamily: t.fonts.uiSemiBold }]}>
              See All
            </Text>
          </Pressable>
        </View>

        <View style={styles.trendingList}>
          {trendingList.length === 0 && <Text style={{ color: t.text2, paddingVertical: 12 }}>{trendingStatus === 'loading' ? 'Loading trending recordings…' : trendingStatus === 'error' ? 'Trending recordings are unavailable. Check your connection.' : search.trim() ? 'No matching trending recordings.' : 'No trending recordings yet.'}</Text>}
          {trendingList.map((item) => {
            const active = player.currentTrack?.id === item.id;
            return (
              <Pressable
                key={item.id}
                onPress={() => player.playTrack(item)}
                style={({ pressed }) => [
                  styles.trendingRow,
                  {
                    backgroundColor: active ? t.accentSoft12 : t.surface,
                    borderColor: active ? withAlpha(t.accent, 0.45) : t.line,
                  },
                  pressed && { opacity: 0.88 },
                ]}
              >
                <Artwork seed={item.seed} label={item.title} uri={item.artworkUrl} size={50} radius={12} />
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
                    {item.artist} · {formatDuration(item.durationMs)}
                  </Text>
                </View>

                <Pressable
                  onPress={(event) => { event.stopPropagation(); if (active) player.toggle(); else player.playTrack(item); }}
                  accessibilityRole="button" accessibilityLabel={active && player.isPlaying ? `Pause ${item.title}` : `Play ${item.title}`}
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
                  onPress={() => openTrackMenu(item)}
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
    paddingBottom: 32,
    gap: 20,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  wordmark: { fontSize: 22, letterSpacing: -0.7 },
  headerCaption: { fontSize: 12, marginTop: 2 },
  headerButton: { width: 46, height: 46, borderRadius: 15, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  hero: { borderRadius: 24, borderWidth: 1, overflow: 'hidden', padding: 22, minHeight: 244, alignItems: 'flex-start', justifyContent: 'center' },
  heroOrb: { position: 'absolute', right: -55, top: -76, width: 220, height: 220, borderRadius: 110, borderWidth: 30 },
  heroEyebrow: { fontSize: 10, letterSpacing: 1.5, marginBottom: 12 },
  heroTitle: { fontSize: 30, lineHeight: 35, letterSpacing: -1 },
  heroDescription: { fontSize: 13, lineHeight: 20, marginTop: 9, maxWidth: 270 },
  heroAction: { flexDirection: 'row', alignItems: 'center', gap: 9, minHeight: 46, borderRadius: 14, paddingHorizontal: 16, marginTop: 20 },
  heroActionText: { color: '#ffffff', fontSize: 13 },
  quickAction: { height: 44, width: 44, borderRadius: 14, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  destinationList: { borderWidth: 1, borderRadius: 20, overflow: 'hidden' },
  destinationRow: { flexDirection: 'row', alignItems: 'center', gap: 13, paddingHorizontal: 14, paddingVertical: 12, minHeight: 72 },
  destinationIcon: { width: 43, height: 43, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  destinationTitle: { fontSize: 14 },
  destinationDetail: { fontSize: 12, marginTop: 3 },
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
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 4,
  },
  sectionEyebrow: { fontSize: 10, letterSpacing: 1.3, marginBottom: 5 },
  sectionTitle: {
    fontSize: 19,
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
