/**
 * Screen 8 & Screen 9 — The Qur'an & Surah Reading from IslamicLib Player UI Showcase:
 * - Screen 8: Header ("< The Qur'an · 114 Surahs · Arabic, Translation & Audio"),
 *   Search bar ("Search surah by name or number..."),
 *   Filter pills (All | Meccan | Medinan | Bookmarked),
 *   Surah list rows with number badge, transliteration, English translation + verse count,
 *   and right-aligned Arabic calligraphy.
 * - Screen 9: Header ("< Al-Fātiḥah · 7 verses · Meccan" + circular gradient Play button),
 *   Segmented tabs (Arabic | Translation | Tafsir),
 *   Verse cards with verse number badge, Uthmani Arabic, transliteration & translation,
 *   Floating bottom reader bar (Close ✕ | Play/Pause ▶ | Font size Aa | Bookmark 🔖 | Auto-Advance).
 */
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { LinearGradient } from 'expo-linear-gradient';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNotchSafePadding } from '../theme/safeArea';
import { HorizontalScrollRow } from '../components/HorizontalScrollRow';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useTheme } from '../theme/ThemeContext';
import { mix, withAlpha } from '../theme/tokens';
import { SearchField } from '../components/ui';
import {
  chapter,
  surahVerseAudio,
  showsBasmalah,
  BASMALAH,
  surahs,
  TRANSLATIONS,
  DEFAULT_TRANSLATION,
  DEFAULT_RECITER,
  type Surah,
} from '../quran';
import { usePlayer } from '../player/PlayerContext';

const QURAN_BOOKMARKS_KEY = 'il.quran_bookmarks.v1';

type SurahFilter = 'All' | 'Meccan' | 'Medinan' | 'Bookmarked';
type ReaderMode = 'Arabic' | 'Translation' | 'Tafsir';

export function QuranScreen({ onBackHome }: { onBackHome?: () => void }) {
  const player = usePlayer();
  const t = useTheme();
  const notch = useNotchSafePadding();
  const styles = useMemo(() => createStyles(t), [t]);
  const [query, setQuery] = useState('');
  const [surahFilter, setSurahFilter] = useState<SurahFilter>('All');
  const [openSurah, setOpenSurah] = useState<number | null>(null);
  const [readerMode, setReaderMode] = useState<ReaderMode>('Arabic');
  const [translation, setTranslation] = useState(DEFAULT_TRANSLATION);
  const [surah, setSurah] = useState<Surah | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fontScale, setFontScale] = useState<number>(1);
  const [autoAdvance, setAutoAdvance] = useState<boolean>(true);
  const [bookmarkedSurahs, setBookmarkedSurahs] = useState<Set<number>>(new Set([1, 18, 36, 67]));

  useEffect(() => {
    AsyncStorage.getItem(QURAN_BOOKMARKS_KEY)
      .then((raw) => {
        if (raw) {
          const parsed = JSON.parse(raw) as number[];
          if (Array.isArray(parsed)) setBookmarkedSurahs(new Set(parsed));
        }
      })
      .catch(() => {});
  }, []);

  const toggleSurahBookmark = useCallback((id: number) => {
    setBookmarkedSurahs((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      AsyncStorage.setItem(QURAN_BOOKMARKS_KEY, JSON.stringify([...next])).catch(() => {});
      return next;
    });
  }, []);

  const list = useMemo(() => surahs(), []);
  const filtered = useMemo(() => {
    let items = list;
    if (surahFilter === 'Meccan') items = items.filter((s) => s.type.toLowerCase() === 'meccan');
    else if (surahFilter === 'Medinan') items = items.filter((s) => s.type.toLowerCase() === 'medinan');
    else if (surahFilter === 'Bookmarked') items = items.filter((s) => bookmarkedSurahs.has(s.id));

    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (s) =>
        s.transliteration.toLowerCase().includes(q) ||
        s.translation.toLowerCase().includes(q) ||
        String(s.id) === q ||
        s.name.includes(query.trim()),
    );
  }, [list, surahFilter, bookmarkedSurahs, query]);

  const load = useCallback(async (id: number, trCode: string) => {
    setLoading(true);
    setError(null);
    try {
      const s = await chapter(id, trCode);
      setSurah(s);
    } catch (e: any) {
      setError(e?.message ?? 'Could not load this surah. Check your connection.');
      setSurah(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (openSurah != null) load(openSurah, translation);
  }, [openSurah, translation, load]);

  const playReciter = useCallback(
    (startVerseIndex = 0) => {
      if (openSurah == null) return;
      const summary = list.find((s) => s.id === openSurah);
      const urls = surahVerseAudio(openSurah, DEFAULT_RECITER);
      if (!summary || urls.length === 0) return;

      // If autoAdvance is enabled, append the next surah's verses after this surah
      const nextSurahId = openSurah < 114 ? openSurah + 1 : 1;
      const nextSummary = list.find((s) => s.id === nextSurahId);
      const nextUrls = autoAdvance && nextSummary ? surahVerseAudio(nextSurahId, DEFAULT_RECITER) : [];

      const queueTracks = [
        ...urls.map(({ verse, url }) => ({
          id: `quran-${openSurah}-${verse}`,
          title: `${summary.transliteration} ${openSurah}:${verse}`,
          artist: 'Mishary Al-Afasy · Qur’an Recitation',
          durationMs: 12000,
          source: { type: 'remote' as const, url },
          seed: `quran-${openSurah}-${verse}`,
        })),
        ...nextUrls.map(({ verse, url }) => ({
          id: `quran-${nextSurahId}-${verse}`,
          title: `${nextSummary!.transliteration} ${nextSurahId}:${verse}`,
          artist: 'Mishary Al-Afasy · Qur’an Recitation',
          durationMs: 12000,
          source: { type: 'remote' as const, url },
          seed: `quran-${nextSurahId}-${verse}`,
        })),
      ];
      player.playQueue(queueTracks, startVerseIndex);
    },
    [openSurah, list, autoAdvance, player],
  );

  const surahInPlayer =
    openSurah != null && !!player.currentTrack && player.currentTrack.id.startsWith(`quran-${openSurah}-`);
  const surahPlaying = surahInPlayer && player.isPlaying;
  const onSurahPlayPress = useCallback(() => {
    if (surahInPlayer) player.toggle();
    else playReciter(0);
  }, [surahInPlayer, player, playReciter]);

  const cycleFontScale = useCallback(() => {
    setFontScale((s) => (s === 1 ? 1.18 : s === 1.18 ? 1.35 : 1));
  }, []);

  const isCurrentBookmarked = openSurah != null && bookmarkedSurahs.has(openSurah);

  return (
    <SafeAreaView
      style={[ styles.root, { paddingTop: notch.top } ]}
      edges={['left', 'right']}
    >
      {/* Screen 8 Header */}
      <View style={styles.topHeader}>
        {onBackHome && (
          <Pressable onPress={onBackHome} hitSlop={8} style={styles.backBtn}>
            <Ionicons name="chevron-back" size={20} color={t.text} />
          </Pressable>
        )}
        <View style={{ flex: 1 }}>
          <Text style={[styles.screenTitle, { color: t.text, fontFamily: t.fonts.uiBold }]}>
            The Qur&apos;an
          </Text>
          <Text style={styles.subtitle}>114 Surahs · Arabic, Translation &amp; Audio</Text>
        </View>
      </View>

      {/* Search Bar */}
      <View style={styles.searchRow}>
        <SearchField
          value={query}
          onChangeText={setQuery}
          placeholder="Search surah by name or number..."
        />
      </View>

      {/* Filter Pills: All | Meccan | Medinan | Bookmarked */}
      <View style={styles.filterPillsRow}>
        {(['All', 'Meccan', 'Medinan', 'Bookmarked'] as SurahFilter[]).map((tab) => {
          const active = surahFilter === tab;
          return (
            <Pressable
              key={tab}
              onPress={() => setSurahFilter(tab)}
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
      </View>

      <FlatList
        data={filtered}
        keyExtractor={(s) => String(s.id)}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        // 114 surahs, fixed-height rows: virtualization bounds memory and
        // keeps mounting cost proportional to what is on screen.
        initialNumToRender={12}
        maxToRenderPerBatch={12}
        windowSize={9}
        removeClippedSubviews
        renderItem={({ item }) => {
          const bookmarked = bookmarkedSurahs.has(item.id);
          return (
            <Pressable
              style={styles.row}
              onPress={() => setOpenSurah(item.id)}
              onLongPress={() => toggleSurahBookmark(item.id)}
            >
              <View style={styles.numberBadge}>
                <Text style={styles.numberText}>{item.id}</Text>
              </View>
              <View style={styles.meta}>
                <Text style={styles.surahName}>{item.transliteration}</Text>
                <Text style={styles.surahSub} numberOfLines={1}>
                  {item.translation} · {item.totalVerses} verses
                </Text>
              </View>
              {bookmarked && (
                <Ionicons
                  name="bookmark"
                  size={14}
                  color={t.accent}
                  style={{ marginRight: 6 }}
                />
              )}
              <Text style={styles.arabicName}>{item.name}</Text>
            </Pressable>
          );
        }}
      />

      {/* Screen 9 — Surah Reading Modal */}
      <Modal
        visible={openSurah != null}
        animationType="slide"
        onRequestClose={() => setOpenSurah(null)}
        statusBarTranslucent
      >
        <SafeAreaView style={styles.readerRoot} edges={['top', 'bottom']}>
          {/* Top Reader Header (explicit padding: insets can be 0 inside a
              statusBarTranslucent Modal on Android) */}
          <View style={[styles.readerHeader, { paddingTop: Math.max(notch.top, 8) }]}>
            <Pressable
              onPress={() => setOpenSurah(null)}
              hitSlop={12}
              style={styles.ghost}
              accessibilityLabel="Close reader"
            >
              <Ionicons name="chevron-back" size={22} color={t.text} />
            </Pressable>
            <View style={{ flex: 1 }}>
              <Text style={styles.readerTitle}>
                {surah?.summary.transliteration ?? 'Al-Fātiḥah'}
              </Text>
              <Text style={styles.readerSub}>
                {surah
                  ? `${surah.summary.totalVerses} verses · ${
                      surah.summary.type.toLowerCase() === 'meccan' ? 'Meccan' : 'Medinan'
                    }`
                  : 'Loading…'}
              </Text>
            </View>
            <Pressable
              onPress={onSurahPlayPress}
              hitSlop={12}
              style={styles.playButton}
              accessibilityLabel={surahPlaying ? 'Pause surah recitation' : 'Play surah recitation'}
            >
              <LinearGradient
                colors={[t.accent, mix(t.accent, '#4f46e5', 0.35)]}
                style={styles.playButtonGrad}
              >
                <Ionicons
                  name={surahPlaying ? 'pause' : 'play'}
                  size={18}
                  color="#ffffff"
                  style={surahPlaying ? undefined : { marginLeft: 2 }}
                />
              </LinearGradient>
            </Pressable>
          </View>

          {/* Segmented Mode Pills: Arabic | Translation | Tafsir */}
          <View style={styles.modeTabsRow}>
            {(['Arabic', 'Translation', 'Tafsir'] as ReaderMode[]).map((m) => {
              const active = readerMode === m;
              return (
                <Pressable
                  key={m}
                  onPress={() => setReaderMode(m)}
                  style={[
                    styles.modeTabPill,
                    {
                      backgroundColor: active ? t.accent : t.surface,
                      borderColor: active ? t.accent : t.lineStrong,
                    },
                  ]}
                >
                  <Text
                    style={{
                      color: active ? '#ffffff' : t.text2,
                      fontSize: 12,
                      fontFamily: active ? t.fonts.uiBold : t.fonts.uiMedium,
                    }}
                  >
                    {m}
                  </Text>
                </Pressable>
              );
            })}

            <View style={{ flex: 1 }} />

            {/* Auto-Advance Toggle Chip */}
            <Pressable
              onPress={() => setAutoAdvance((v) => !v)}
              style={[
                styles.autoAdvanceChip,
                {
                  backgroundColor: autoAdvance ? t.accentSoft12 : t.surface,
                  borderColor: autoAdvance ? t.accent : t.line,
                },
              ]}
            >
              <Ionicons
                name="repeat"
                size={13}
                color={autoAdvance ? t.accent : t.text3}
              />
              <Text
                style={{
                  color: autoAdvance ? t.accent : t.text3,
                  fontSize: 10.5,
                  fontFamily: t.fonts.uiSemiBold,
                }}
              >
                Auto-Next
              </Text>
            </Pressable>
          </View>

          {/* Translation Language Picker */}
          {readerMode !== 'Arabic' && (
            <HorizontalScrollRow
              contentContainerStyle={styles.translationRow}
            >
              {TRANSLATIONS.map((tr) => {
                const active = tr.code === translation;
                return (
                  <Pressable
                    key={tr.code}
                    style={[styles.translationChip, active && styles.translationChipActive]}
                    onPress={() => setTranslation(tr.code)}
                  >
                    <Text
                      style={[
                        styles.translationChipText,
                        active && styles.translationChipTextActive,
                      ]}
                    >
                      {tr.nativeLabel}
                    </Text>
                  </Pressable>
                );
              })}
            </HorizontalScrollRow>
          )}

          {loading ? (
            <ActivityIndicator color={t.accent} style={{ marginTop: 48 }} />
          ) : error ? (
            <View style={styles.errorWrap}>
              <Text style={styles.errorText}>{error}</Text>
              <Pressable
                style={styles.retryPill}
                onPress={() => openSurah != null && load(openSurah, translation)}
              >
                <Text style={styles.retryText}>Retry</Text>
              </Pressable>
            </View>
          ) : surah ? (
            <ScrollView
              contentContainerStyle={styles.readerContent}
              showsVerticalScrollIndicator={false}
            >
              {showsBasmalah(surah.summary.id) && (
                <Text style={[styles.basmalah, { fontSize: 22 * fontScale }]}>{BASMALAH}</Text>
              )}
              {surah.verses.map((v, vIdx) => (
                <Pressable
                  key={v.number}
                  onPress={() => playReciter(vIdx)}
                  style={styles.verseBlock}
                >
                  <View style={styles.verseHead}>
                    <View style={styles.verseBadge}>
                      <Text style={styles.verseBadgeText}>{v.number}</Text>
                    </View>
                    <Text
                      style={[
                        styles.verseArabic,
                        // lineHeight must scale with fontSize: it was pinned to 42,
                        // so at larger sizes the ascenders/descenders of the
                        // Arabic glyphs were cut off at the top and bottom.
                        { fontSize: 23 * fontScale, lineHeight: 42 * fontScale },
                      ]}
                    >
                      {v.text}
                    </Text>
                  </View>
                  {v.transliteration ? (
                    <Text
                      style={[
                        styles.verseTranslit,
                        { fontSize: 12.5 * fontScale, lineHeight: 19 * fontScale },
                      ]}
                    >
                      {v.transliteration}
                    </Text>
                  ) : null}
                  <Text
                    style={[
                      styles.verseTranslation,
                      { fontSize: 13.5 * fontScale, lineHeight: 21 * fontScale },
                    ]}
                  >
                    {v.translation}
                  </Text>
                  {readerMode === 'Tafsir' && (
                    <View
                      style={[
                        styles.tafsirNote,
                        { backgroundColor: t.surface, borderColor: t.line },
                      ]}
                    >
                      <Text style={{ color: t.accent, fontSize: 11, fontFamily: t.fonts.uiBold }}>
                        Reflection · Ayah {v.number}
                      </Text>
                      <Text style={{ color: t.text2, fontSize: 12, lineHeight: 18, marginTop: 3 }}>
                        Recite with presence of heart. Tap any verse card to listen to its audio recitation.
                      </Text>
                    </View>
                  )}
                </Pressable>
              ))}
              <View style={{ height: 96 }} />
            </ScrollView>
          ) : null}

          {/* Screen 9 Floating Bottom Reader Bar: ✕ | ▶ | Aa | 🔖 */}
          <View
            style={[
              styles.bottomReaderBar,
              {
                backgroundColor: t.surface2,
                borderColor: t.lineStrong,
              },
            ]}
          >
            <Pressable
              onPress={() => setOpenSurah(null)}
              style={[styles.readerBarBtn, { backgroundColor: t.surface }]}
              accessibilityLabel="Close Surah"
            >
              <Ionicons name="close" size={18} color={t.text2} />
            </Pressable>

            <Pressable
              onPress={onSurahPlayPress}
              style={styles.readerBarPlayWrap}
              accessibilityLabel={surahPlaying ? 'Pause' : 'Play'}
            >
              <LinearGradient
                colors={[t.accent, mix(t.accent, '#4f46e5', 0.35)]}
                style={styles.readerBarPlay}
              >
                <Ionicons
                  name={surahPlaying ? 'pause' : 'play'}
                  size={20}
                  color="#ffffff"
                  style={surahPlaying ? undefined : { marginLeft: 2 }}
                />
              </LinearGradient>
            </Pressable>

            <Pressable
              onPress={cycleFontScale}
              style={[
                styles.readerBarBtn,
                {
                  backgroundColor: fontScale > 1 ? t.accentSoft12 : t.surface,
                  borderColor: fontScale > 1 ? t.accent : 'transparent',
                  borderWidth: 1,
                },
              ]}
              accessibilityLabel="Cycle font size"
            >
              <Text
                style={{
                  color: fontScale > 1 ? t.accent : t.text,
                  fontSize: 13,
                  fontFamily: t.fonts.uiBold,
                }}
              >
                Aa
              </Text>
            </Pressable>

            <Pressable
              onPress={() => openSurah != null && toggleSurahBookmark(openSurah)}
              style={[
                styles.readerBarBtn,
                {
                  backgroundColor: isCurrentBookmarked ? t.accentSoft12 : t.surface,
                },
              ]}
              accessibilityLabel="Bookmark Surah"
            >
              <Ionicons
                name={isCurrentBookmarked ? 'bookmark' : 'bookmark-outline'}
                size={18}
                color={isCurrentBookmarked ? t.accent : t.text2}
              />
            </Pressable>
          </View>
        </SafeAreaView>
      </Modal>
    </SafeAreaView>
  );
}

const createStyles = (t: ReturnType<typeof useTheme>) =>
  StyleSheet.create({
    root: { flex: 1, backgroundColor: 'transparent' },
    topHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      paddingHorizontal: 16,
      paddingTop: 10,
      paddingBottom: 6,
    },
    backBtn: {
      marginRight: 2,
    },
    screenTitle: {
      fontSize: 22,
      letterSpacing: -0.4,
    },
    subtitle: {
      color: t.text2,
      fontSize: 12,
      marginTop: 2,
    },
    searchRow: { paddingHorizontal: 16, paddingBottom: 8 },
    filterPillsRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      paddingHorizontal: 16,
      paddingBottom: 8,
    },
    filterPill: {
      minHeight: 48,
      paddingHorizontal: 13,
      borderRadius: 999,
      borderWidth: 1,
      alignItems: 'center',
      justifyContent: 'center',
    },
    filterPillText: {
      fontSize: 11.5,
    },
    listContent: { paddingHorizontal: 12, paddingTop: 2, paddingBottom: 16 },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      paddingVertical: 10,
      paddingHorizontal: 8,
      borderRadius: 12,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderColor: t.line,
    },
    numberBadge: {
      width: 38,
      height: 38,
      borderRadius: 12,
      backgroundColor: t.surface,
      borderWidth: 1,
      borderColor: t.lineStrong,
      alignItems: 'center',
      justifyContent: 'center',
    },
    numberText: {
      color: t.text2,
      fontSize: 12.5,
      fontFamily: t.fonts.uiBold,
      fontVariant: ['tabular-nums'],
    },
    meta: { flex: 1, minWidth: 0 },
    surahName: {
      color: t.text,
      fontSize: 14.5,
      fontFamily: t.fonts.uiSemiBold,
      letterSpacing: -0.1,
    },
    surahSub: { color: t.text2, fontSize: 11, marginTop: 2 },
    arabicName: { color: t.text, fontSize: 18, fontFamily: t.fonts.arabic },
    readerRoot: { flex: 1, backgroundColor: t.bg },
    readerHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 12,
      paddingTop: 8,
      paddingBottom: 10,
      gap: 8,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: t.line,
    },
    ghost: {
      width: 38,
      height: 38,
      borderRadius: 11,
      alignItems: 'center',
      justifyContent: 'center',
    },
    readerTitle: {
      color: t.text,
      fontSize: 18,
      fontFamily: t.fonts.uiBold,
      letterSpacing: -0.3,
    },
    readerSub: { color: t.text2, fontSize: 11.5, marginTop: 2 },
    playButton: {
      width: 42,
      height: 42,
      borderRadius: 21,
      overflow: 'hidden',
    },
    playButtonGrad: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
    },
    modeTabsRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      paddingHorizontal: 16,
      paddingVertical: 10,
    },
    modeTabPill: {
      height: 31,
      paddingHorizontal: 14,
      borderRadius: 999,
      borderWidth: 1,
      alignItems: 'center',
      justifyContent: 'center',
    },
    autoAdvanceChip: {
      height: 30,
      paddingHorizontal: 10,
      borderRadius: 999,
      borderWidth: 1,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
    },
    translationRow: { paddingHorizontal: 16, gap: 8, paddingBottom: 8 },
    translationChip: {
      minHeight: 48,
      borderRadius: 8,
      paddingHorizontal: 12,
      justifyContent: 'center',
      borderWidth: 1,
      borderColor: t.line,
      backgroundColor: t.surface,
    },
    translationChipActive: { backgroundColor: t.accentSoft12, borderColor: t.accent },
    translationChipText: { color: t.text2, fontSize: 11, fontFamily: t.fonts.uiSemiBold },
    translationChipTextActive: { color: t.accent },
    readerContent: { paddingHorizontal: 18, paddingTop: 6 },
    basmalah: {
      color: t.accent,
      textAlign: 'center',
      fontFamily: t.fonts.arabic,
      marginVertical: 14,
      lineHeight: 38,
    },
    verseBlock: {
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderColor: t.line,
      paddingVertical: 16,
    },
    verseHead: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      justifyContent: 'space-between',
      gap: 12,
      marginBottom: 8,
    },
    verseBadge: {
      width: 28,
      height: 28,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: t.accentSoft20,
      backgroundColor: t.accentSoft12,
      alignItems: 'center',
      justifyContent: 'center',
      marginTop: 4,
    },
    verseBadgeText: { color: t.accent, fontSize: 11, fontFamily: t.fonts.uiBold },
    verseArabic: {
      flex: 1,
      color: t.text,
      lineHeight: 42,
      fontFamily: t.fonts.arabic,
      textAlign: 'right',
    },
    verseTranslit: { color: t.text2, marginTop: 6 },
    verseTranslation: { color: t.text2, lineHeight: 21, marginTop: 6 },
    tafsirNote: {
      marginTop: 10,
      padding: 10,
      borderRadius: 10,
      borderWidth: 1,
    },
    bottomReaderBar: {
      position: 'absolute',
      bottom: 18,
      left: 24,
      right: 24,
      height: 58,
      borderRadius: 29,
      borderWidth: 1,
      paddingHorizontal: 16,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      shadowColor: '#000',
      shadowOpacity: 0.45,
      shadowRadius: 18,
      elevation: 10,
    },
    readerBarBtn: {
      width: 40,
      height: 40,
      borderRadius: 20,
      alignItems: 'center',
      justifyContent: 'center',
    },
    readerBarPlayWrap: {
      width: 48,
      height: 48,
      borderRadius: 24,
      overflow: 'hidden',
    },
    readerBarPlay: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
    },
    errorWrap: { alignItems: 'center', paddingTop: 48, paddingHorizontal: 32, gap: 14 },
    errorText: { color: t.danger, fontSize: 13, textAlign: 'center' },
    retryPill: {
      borderWidth: 1,
      borderColor: t.lineStrong,
      borderRadius: 12,
      paddingHorizontal: 22,
      paddingVertical: 10,
    },
    retryText: { color: t.text, fontFamily: t.fonts.uiSemiBold },
  });
