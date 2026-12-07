/**
 * Qur'an — 114 surahs from the bundled index; text streams from the
 * quran-json CDN (cached on disk, works offline after first read).
 * Reader shows Arabic + transliteration + selected translation, and can
 * play verse-by-verse recitation through the audio engine.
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
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme } from '../theme/ThemeContext';
import { SearchField, SectionHeader } from '../components/ui';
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

export function QuranScreen() {
  const player = usePlayer();
  const t = useTheme();
  const styles = useMemo(() => createStyles(t), [t]);
  const [query, setQuery] = useState('');
  const [openSurah, setOpenSurah] = useState<number | null>(null);
  const [translation, setTranslation] = useState(DEFAULT_TRANSLATION);
  const [surah, setSurah] = useState<Surah | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const list = useMemo(() => surahs(), []);
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (s) =>
        s.transliteration.toLowerCase().includes(q) ||
        s.translation.toLowerCase().includes(q) ||
        String(s.id) === q ||
        s.name.includes(query.trim()),
    );
  }, [list, query]);

  const load = useCallback(async (id: number, t: string) => {
    setLoading(true);
    setError(null);
    try {
      const s = await chapter(id, t);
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

  const playReciter = useCallback(() => {
    if (openSurah == null) return;
    const summary = list.find((s) => s.id === openSurah);
    const urls = surahVerseAudio(openSurah, DEFAULT_RECITER);
    if (!summary || urls.length === 0) return;
    player.playQueue(
      urls.map(({ verse, url }) => ({
        id: `quran-${openSurah}-${verse}`,
        title: `${summary.transliteration} ${openSurah}:${verse}`,
        artist: 'Qur’an recitation',
        durationMs: 0,
        source: { type: 'remote', url },
        seed: `quran-${openSurah}-${verse}`,
      })),
      0,
    );
  }, [openSurah, list, player]);

  // The header button toggles pause/play when this surah's verses are the loaded queue.
  const surahInPlayer =
    openSurah != null && !!player.currentTrack && player.currentTrack.id.startsWith(`quran-${openSurah}-`);
  const surahPlaying = surahInPlayer && player.isPlaying;
  const onSurahPlayPress = useCallback(() => {
    if (surahInPlayer) player.toggle();
    else playReciter();
  }, [surahInPlayer, player, playReciter]);

  return (
    <SafeAreaView style={styles.root} edges={['top']}>
      <SectionHeader overline="WORSHIP · QUR'AN" title="The Qur'an" />
      <Text style={styles.subtitle}>114 surahs — Arabic text with translation, recitation by verse.</Text>

      <View style={styles.searchRow}>
        <SearchField
          value={query}
          onChangeText={setQuery}
          placeholder="Search surah by name or number…"
        />
      </View>

      <FlatList
        data={filtered}
        keyExtractor={(s) => String(s.id)}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        removeClippedSubviews
        initialNumToRender={10}
        maxToRenderPerBatch={10}
        windowSize={7}
        updateCellsBatchingPeriod={50}
        renderItem={({ item }) => (
          <Pressable style={styles.row} onPress={() => setOpenSurah(item.id)}>
            <View style={styles.numberBadge}>
              <Text style={styles.numberText}>{item.id}</Text>
            </View>
            <View style={styles.meta}>
              <Text style={styles.surahName}>{item.transliteration}</Text>
              <Text style={styles.surahSub} numberOfLines={1}>
                {item.translation} • {item.totalVerses} verses • {item.type === 'meccan' ? 'Meccan' : 'Medinan'}
              </Text>
            </View>
            <Text style={styles.arabicName}>{item.name}</Text>
          </Pressable>
        )}
      />

      {/* reader */}
      <Modal visible={openSurah != null} animationType="slide" onRequestClose={() => setOpenSurah(null)} statusBarTranslucent>
        <SafeAreaView style={styles.readerRoot} edges={['top', 'bottom']}>
          <View style={styles.readerHeader}>
            <Pressable onPress={() => setOpenSurah(null)} hitSlop={12} style={styles.ghost} accessibilityLabel="Close reader">
              <Ionicons name="chevron-back" size={24} color={t.text} />
            </Pressable>
            <View style={{ flex: 1 }}>
              <Text style={styles.readerTitle}>{surah?.summary.transliteration ?? '…'}</Text>
              <Text style={styles.readerSub}>
                {surah ? `${surah.summary.translation} • ${surah.summary.totalVerses} verses` : 'Loading…'}
              </Text>
            </View>
            <Pressable
              onPress={onSurahPlayPress}
              hitSlop={12}
              style={styles.playButton}
              accessibilityLabel={surahPlaying ? 'Pause surah recitation' : 'Play surah recitation'}
              accessibilityRole="button"
              accessibilityState={surahPlaying ? { selected: true } : {}}
            >
              <Ionicons
                name={surahPlaying ? 'pause' : 'play'}
                size={20}
                color={'#0e0e11'}
                style={surahPlaying ? undefined : { marginLeft: 2 }}
              />
            </Pressable>
          </View>

          {/* translation picker */}
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.translationRow}>
            {TRANSLATIONS.map((tr) => {
              const active = tr.code === translation;
              return (
                <Pressable key={tr.code} style={[styles.translationChip, active && styles.translationChipActive]} onPress={() => setTranslation(tr.code)}>
                  <Text style={[styles.translationChipText, active && styles.translationChipTextActive]}>{tr.nativeLabel}</Text>
                </Pressable>
              );
            })}
          </ScrollView>

          {loading ? (
            <ActivityIndicator color={t.accent} style={{ marginTop: 48 }} />
          ) : error ? (
            <View style={styles.errorWrap}>
              <Text style={styles.errorText}>{error}</Text>
              <Pressable style={styles.retryPill} onPress={() => openSurah != null && load(openSurah, translation)}>
                <Text style={styles.retryText}>Retry</Text>
              </Pressable>
            </View>
          ) : surah ? (
            <ScrollView contentContainerStyle={styles.readerContent} showsVerticalScrollIndicator={false}>
              {showsBasmalah(surah.summary.id) && <Text style={styles.basmalah}>{BASMALAH}</Text>}
              {surah.verses.map((v) => (
                <View key={v.number} style={styles.verseBlock}>
                  <View style={styles.verseHead}>
                    <View style={styles.verseBadge}><Text style={styles.verseBadgeText}>{v.number}</Text></View>
                  </View>
                  <Text style={styles.verseArabic}>{v.text}</Text>
                  {v.transliteration ? <Text style={styles.verseTranslit}>{v.transliteration}</Text> : null}
                  <Text style={styles.verseTranslation}>{v.translation}</Text>
                </View>
              ))}
              <View style={{ height: 32 }} />
            </ScrollView>
          ) : null}
        </SafeAreaView>
      </Modal>
    </SafeAreaView>
  );
}

const createStyles = (t: ReturnType<typeof useTheme>) =>
  StyleSheet.create({
    root: { flex: 1, backgroundColor: 'transparent' },
    subtitle: {
      color: t.text2,
      fontSize: 12,
      paddingHorizontal: 16,
      paddingBottom: 10,
      marginTop: -6,
    },
    searchRow: { paddingHorizontal: 16, paddingBottom: 8 },
    listContent: { paddingHorizontal: 12, paddingTop: 2, paddingBottom: 12 },
    row: {
      flexDirection: 'row', alignItems: 'center', gap: 12,
      paddingVertical: 9, paddingHorizontal: 8, borderRadius: 12,
      borderBottomWidth: StyleSheet.hairlineWidth, borderColor: t.line,
    },
    numberBadge: {
      width: 40, height: 40, borderRadius: 20,
      backgroundColor: t.accentSoft12, borderWidth: 1, borderColor: t.accentSoft20,
      alignItems: 'center', justifyContent: 'center',
    },
    numberText: { color: t.accent, fontSize: 12.5, fontFamily: t.fonts.uiSemiBold, fontVariant: ['tabular-nums'] },
    meta: { flex: 1, minWidth: 0 },
    surahName: { color: t.text, fontSize: 14.5, fontFamily: t.fonts.uiSemiBold, letterSpacing: -0.1 },
    surahSub: { color: t.text2, fontSize: 10.5, marginTop: 2 },
    arabicName: { color: t.accent, fontSize: 18, fontFamily: t.fonts.arabic },
    readerRoot: { flex: 1, backgroundColor: t.bg },
    readerHeader: {
      flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8,
      paddingTop: 6, paddingBottom: 10, gap: 6,
      borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: t.line,
    },
    ghost: { width: 40, height: 40, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
    readerTitle: { color: t.text, fontSize: 16.5, fontFamily: t.fonts.uiBold, letterSpacing: -0.3 },
    readerSub: { color: t.text2, fontSize: 11, marginTop: 2 },
    playButton: {
      width: 42, height: 42, borderRadius: 12, backgroundColor: t.accent,
      alignItems: 'center', justifyContent: 'center', marginRight: 6,
      shadowColor: t.accent, shadowOpacity: 0.4, shadowRadius: 8, elevation: 4,
    },
    translationRow: { paddingHorizontal: 14, gap: 8, paddingVertical: 10 },
    translationChip: {
      height: 30, borderRadius: 9, paddingHorizontal: 13, justifyContent: 'center',
      borderWidth: 1, borderColor: t.line, backgroundColor: t.surface3,
    },
    translationChipActive: { backgroundColor: t.accentSoft12, borderColor: t.accent },
    translationChipText: { color: t.text2, fontSize: 11, fontFamily: t.fonts.uiSemiBold },
    translationChipTextActive: { color: t.accent },
    readerContent: { paddingHorizontal: 18, paddingTop: 6 },
    basmalah: {
      color: t.accent, fontSize: 22, textAlign: 'center', fontFamily: t.fonts.arabic,
      marginVertical: 14, lineHeight: 36,
    },
    verseBlock: {
      borderBottomWidth: StyleSheet.hairlineWidth, borderColor: t.line,
      paddingVertical: 14,
    },
    verseHead: { flexDirection: 'row', marginBottom: 8 },
    verseBadge: {
      width: 26, height: 26, borderRadius: 13,
      borderWidth: 1, borderColor: t.accentSoft20, backgroundColor: t.accentSoft12,
      alignItems: 'center', justifyContent: 'center',
    },
    verseBadgeText: { color: t.accent, fontSize: 10, fontFamily: t.fonts.uiBold },
    verseArabic: {
      color: t.text, fontSize: 23, lineHeight: 40, fontFamily: t.fonts.arabic,
      textAlign: 'right', writingDirection: 'rtl',
    },
    verseTranslit: { color: t.text3, fontSize: 12, marginTop: 8, fontStyle: 'italic' },
    verseTranslation: { color: t.text2, fontSize: 13.5, lineHeight: 20.5, marginTop: 6 },
    errorWrap: { alignItems: 'center', paddingTop: 48, paddingHorizontal: 32, gap: 14 },
    errorText: { color: t.danger, fontSize: 13, textAlign: 'center' },
    retryPill: { borderWidth: 1, borderColor: t.lineStrong, borderRadius: 12, paddingHorizontal: 22, paddingVertical: 10 },
    retryText: { color: t.text, fontFamily: t.fonts.uiSemiBold },
  });
