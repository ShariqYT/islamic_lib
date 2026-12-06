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
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { palette, serif } from '../theme';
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

  return (
    <SafeAreaView style={styles.root} edges={['top']}>
      <View style={styles.header}>
        <Text style={styles.overline}>AL-QUR'AN</Text>
        <Text style={styles.title}>The Qur'an</Text>
        <Text style={styles.subtitle}>114 surahs — Arabic text with translation, recitation by verse.</Text>
      </View>

      <View style={styles.searchRow}>
        <View style={styles.searchPill}>
          <Ionicons name="search" size={17} color={palette.accent} />
          <TextInput
            style={styles.searchInput}
            placeholder="Search surah by name or number…"
            placeholderTextColor={palette.tertiary}
            value={query}
            onChangeText={setQuery}
            autoCorrect={false}
          />
          {query.length > 0 && (
            <Pressable onPress={() => setQuery('')} hitSlop={10}>
              <Ionicons name="close-circle" size={17} color={palette.muted} />
            </Pressable>
          )}
        </View>
      </View>

      <FlatList
        data={filtered}
        keyExtractor={(s) => String(s.id)}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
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
              <Ionicons name="chevron-back" size={24} color={palette.text} />
            </Pressable>
            <View style={{ flex: 1 }}>
              <Text style={styles.readerTitle}>{surah?.summary.transliteration ?? '…'}</Text>
              <Text style={styles.readerSub}>
                {surah ? `${surah.summary.translation} • ${surah.summary.totalVerses} verses` : 'Loading…'}
              </Text>
            </View>
            <Pressable onPress={playReciter} hitSlop={12} style={styles.playButton} accessibilityLabel="Play surah recitation">
              <Ionicons name="play" size={20} color={palette.onAccent} style={{ marginLeft: 2 }} />
            </Pressable>
          </View>

          {/* translation picker */}
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.translationRow}>
            {TRANSLATIONS.map((t) => {
              const active = t.code === translation;
              return (
                <Pressable key={t.code} style={[styles.translationChip, active && styles.translationChipActive]} onPress={() => setTranslation(t.code)}>
                  <Text style={[styles.translationChipText, active && styles.translationChipTextActive]}>{t.nativeLabel}</Text>
                </Pressable>
              );
            })}
          </ScrollView>

          {loading ? (
            <ActivityIndicator color={palette.accent} style={{ marginTop: 48 }} />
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

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: palette.base },
  header: { paddingHorizontal: 16, paddingTop: 12, paddingBottom: 10 },
  overline: { color: palette.tertiary, fontSize: 10, fontWeight: '800', letterSpacing: 1.8 },
  title: { color: palette.text, fontSize: 24, fontWeight: '700', fontFamily: serif, marginTop: 2 },
  subtitle: { color: palette.muted, fontSize: 12, marginTop: 3 },
  searchRow: { paddingHorizontal: 16, paddingBottom: 8 },
  searchPill: {
    height: 44, borderRadius: 22, backgroundColor: '#141F1B',
    borderWidth: 1, borderColor: palette.lineStrong,
    flexDirection: 'row', alignItems: 'center', paddingHorizontal: 13, gap: 10,
  },
  searchInput: { flex: 1, color: palette.text, fontSize: 13.5, paddingVertical: 0 },
  listContent: { paddingHorizontal: 12, paddingTop: 4, paddingBottom: 12 },
  row: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    paddingVertical: 10, paddingHorizontal: 8, borderRadius: 12,
    borderBottomWidth: StyleSheet.hairlineWidth, borderColor: palette.line,
  },
  numberBadge: {
    width: 40, height: 40, borderRadius: 20,
    backgroundColor: palette.surface2, borderWidth: 1, borderColor: palette.lineStrong,
    alignItems: 'center', justifyContent: 'center',
  },
  numberText: { color: palette.gold, fontSize: 13, fontWeight: '700' },
  meta: { flex: 1, minWidth: 0 },
  surahName: { color: palette.text, fontSize: 15, fontWeight: '700' },
  surahSub: { color: palette.muted, fontSize: 11, marginTop: 2 },
  arabicName: { color: palette.gold, fontSize: 17 },
  readerRoot: { flex: 1, backgroundColor: palette.base },
  readerHeader: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8, paddingVertical: 8, gap: 6 },
  ghost: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  readerTitle: { color: palette.text, fontSize: 17, fontWeight: '700', fontFamily: serif },
  readerSub: { color: palette.muted, fontSize: 11.5, marginTop: 1 },
  playButton: {
    width: 44, height: 44, borderRadius: 22, backgroundColor: palette.accent,
    alignItems: 'center', justifyContent: 'center', marginRight: 6,
  },
  translationRow: { paddingHorizontal: 14, gap: 8, paddingBottom: 10 },
  translationChip: {
    height: 32, borderRadius: 16, paddingHorizontal: 14, justifyContent: 'center',
    backgroundColor: palette.surface3,
  },
  translationChipActive: { backgroundColor: palette.accent },
  translationChipText: { color: palette.text, fontSize: 12, fontWeight: '600' },
  translationChipTextActive: { color: palette.onAccent },
  readerContent: { paddingHorizontal: 18, paddingTop: 6 },
  basmalah: {
    color: palette.gold, fontSize: 21, textAlign: 'center',
    marginVertical: 14, lineHeight: 34,
  },
  verseBlock: {
    borderBottomWidth: StyleSheet.hairlineWidth, borderColor: palette.line,
    paddingVertical: 14,
  },
  verseHead: { flexDirection: 'row', marginBottom: 8 },
  verseBadge: {
    width: 26, height: 26, borderRadius: 13,
    borderWidth: 1, borderColor: palette.lineStrong,
    alignItems: 'center', justifyContent: 'center',
  },
  verseBadgeText: { color: palette.gold, fontSize: 10, fontWeight: '700' },
  verseArabic: {
    color: palette.text, fontSize: 23, lineHeight: 40,
    textAlign: 'right', writingDirection: 'rtl',
  },
  verseTranslit: { color: palette.tertiary, fontSize: 12.5, marginTop: 8, fontStyle: 'italic' },
  verseTranslation: { color: palette.muted, fontSize: 14, lineHeight: 21, marginTop: 6 },
  errorWrap: { alignItems: 'center', paddingTop: 48, paddingHorizontal: 32, gap: 14 },
  errorText: { color: '#E5A0A0', fontSize: 13, textAlign: 'center' },
  retryPill: { borderWidth: 1, borderColor: palette.lineStrong, borderRadius: 18, paddingHorizontal: 22, paddingVertical: 9 },
  retryText: { color: palette.text, fontWeight: '600' },
});
