/**
 * Worship — bundled du'as, Hisn al-Muslim chapters (fetched through the
 * website's allowlisted proxy), a dhikr counter, and prayer guides.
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
import { SectionHeader } from '../components/ui';
import { rawRequest } from '../api';
import duasJson from '../assets/duas.json';
import hisnIndexJson from '../assets/hisn-index.json';
import prayerGuidesJson from '../assets/prayer-guides.json';

type Segment = 'duas' | 'hisn' | 'dhikr' | 'guides';

interface DuaItem {
  id: string; title: string; category: string;
  arabic: string; transliteration: string; meaning: string; source?: string;
}
interface HisnChapter { id: number; title: string }
interface HisnEntry { arabic: string; transliteration: string; translation: string; audio?: string | null }
interface PrayerGuide { id: string; prayer: string; label: string; count: number; time: string; note: string; kind: string }
interface PrayerStep { name: string; title: string; pose: string; arabic: string; transliteration: string; meaning: string; instruction: string }

const DUAS = duasJson as DuaItem[];
const HISN_CHAPTERS = hisnIndexJson as HisnChapter[];
const GUIDE_DATA = prayerGuidesJson as {
  prayerGuides?: PrayerGuide[];
  prayerSteps?: PrayerStep[];
};
const PRAYER_GUIDES = GUIDE_DATA.prayerGuides ?? [];
const PRAYER_STEPS = GUIDE_DATA.prayerSteps ?? [];

const DHIKR_PRESETS = [
  { id: 'subhanallah', arabic: 'سُبْحَانَ ٱللَّهِ', transliteration: 'SubhanAllah', meaning: 'Glory be to Allah', target: 33 },
  { id: 'alhamdulillah', arabic: 'ٱلْحَمْدُ لِلَّهِ', transliteration: 'Alhamdulillah', meaning: 'All praise is for Allah', target: 33 },
  { id: 'allahu-akbar', arabic: 'ٱللَّهُ أَكْبَرُ', transliteration: 'Allahu Akbar', meaning: 'Allah is the Greatest', target: 33 },
  { id: 'tahlil', arabic: 'لَا إِلَٰهَ إِلَّا ٱللَّهُ', transliteration: 'La ilaha illallah', meaning: 'There is no god but Allah', target: 100 },
  { id: 'istighfar', arabic: 'أَسْتَغْفِرُ ٱللَّهَ', transliteration: 'Astaghfirullah', meaning: "I seek Allah's forgiveness", target: 100 },
  { id: 'salawat', arabic: 'ٱللَّٰهُمَّ صَلِّ عَلَىٰ مُحَمَّدٍ', transliteration: "Allahumma salli 'ala Muhammad", meaning: 'O Allah, bless Muhammad ﷺ', target: 100 },
  { id: 'hasbunallah', arabic: 'حَسْبُنَا ٱللَّهُ وَنِعْمَ ٱلْوَكِيلُ', transliteration: "Hasbunallahu wa ni'mal wakeel", meaning: 'Allah is sufficient for us', target: 100 },
];

function Expandable({ title, children }: { title: string; children: React.ReactNode }) {
  const t = useTheme();
  const expandStyles = useMemo(() => createExpandStyles(t), [t]);
  const [open, setOpen] = useState(false);
  return (
    <View style={expandStyles.wrap}>
      <Pressable style={expandStyles.header} onPress={() => setOpen((v) => !v)} accessibilityRole="button">
        <Text style={expandStyles.title}>{title}</Text>
        <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={18} color={t.text2} />
      </Pressable>
      {open && <View style={expandStyles.body}>{children}</View>}
    </View>
  );
}
const createExpandStyles = (t: ReturnType<typeof useTheme>) =>
  StyleSheet.create({
    wrap: {
      borderWidth: StyleSheet.hairlineWidth, borderColor: t.line, borderRadius: 14,
      backgroundColor: t.surface, marginBottom: 8, overflow: 'hidden',
    },
    header: { paddingHorizontal: 14, paddingVertical: 13, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
    title: { color: t.text, fontSize: 13, fontFamily: t.fonts.uiSemiBold, flex: 1, letterSpacing: -0.1 },
    body: { paddingHorizontal: 14, paddingBottom: 14, borderTopWidth: StyleSheet.hairlineWidth, borderColor: t.line, paddingTop: 12 },
  });

function DuasSegment() {
  const t = useTheme();
  const styles = useMemo(() => createStyles(t), [t]);
  return (
    <ScrollView contentContainerStyle={styles.segmentContent} showsVerticalScrollIndicator={false}>
      <Text style={styles.segmentIntro}>Du'as from the Qur'an and Sunnah — tap to expand.</Text>
      {DUAS.map((dua) => (
        <Expandable key={dua.id} title={dua.title}>
          <Text style={styles.arabic}>{dua.arabic}</Text>
          <Text style={styles.transliteration}>{dua.transliteration}</Text>
          <Text style={styles.meaning}>{dua.meaning}</Text>
          {dua.source ? <Text style={styles.source}>{dua.source}</Text> : null}
        </Expandable>
      ))}
      <View style={{ height: 20 }} />
    </ScrollView>
  );
}

function HisnSegment() {
  const t = useTheme();
  const styles = useMemo(() => createStyles(t), [t]);
  const [openChapter, setOpenChapter] = useState<HisnChapter | null>(null);
  const [entries, setEntries] = useState<HisnEntry[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (chapter: HisnChapter) => {
    setLoading(true);
    setError(null);
    try {
      const { status, text } = await rawRequest('GET', `/api/worship/hisn/${chapter.id}`);
      if (status !== 200) {
        throw new Error(status === 502
          ? 'The external Hisn al-Muslim collection is temporarily unavailable.'
          : `Could not load this chapter (${status}).`);
      }
      const entriesJson = JSON.parse(text)?.entries ?? [];
      setEntries(entriesJson.map((o: any) => ({
        arabic: String(o.ARABIC_TEXT ?? ''),
        transliteration: String(o.TRANSLITERATION ?? o.TRANSLIT ?? ''),
        translation: String(o.TRANSLATION ?? o.LANG_ID ?? ''),
        audio: o.AUDIO && o.AUDIO !== 'null' ? String(o.AUDIO) : null,
      })));
    } catch (e: any) {
      setError(e?.message ?? 'Could not load this chapter.');
      setEntries([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (openChapter) load(openChapter);
  }, [openChapter, load]);

  return (
    <View style={{ flex: 1 }}>
      <FlatList
        data={HISN_CHAPTERS}
        keyExtractor={(c) => String(c.id)}
        contentContainerStyle={styles.segmentContent}
        showsVerticalScrollIndicator={false}
        removeClippedSubviews
        initialNumToRender={10}
        maxToRenderPerBatch={10}
        windowSize={7}
        updateCellsBatchingPeriod={50}
        ListHeaderComponent={<Text style={styles.segmentIntro}>Hisn al-Muslim — 132 chapters of fortified supplications.</Text>}
        renderItem={({ item }) => (
          <Pressable style={styles.hisnRow} onPress={() => { setOpenChapter(item); setEntries(null); }}>
            <Text style={styles.hisnId}>{item.id}</Text>
            <Text style={styles.hisnTitle} numberOfLines={2}>{item.title}</Text>
            <Ionicons name="chevron-forward" size={16} color={t.text3} />
          </Pressable>
        )}
      />

      <Modal visible={openChapter != null} animationType="slide" onRequestClose={() => setOpenChapter(null)} statusBarTranslucent>
        <SafeAreaView style={styles.modalRoot} edges={['top', 'bottom']}>
          <View style={styles.modalHeader}>
            <Pressable onPress={() => setOpenChapter(null)} hitSlop={12} style={styles.ghost} accessibilityLabel="Close">
              <Ionicons name="chevron-back" size={24} color={t.text} />
            </Pressable>
            <Text style={styles.modalTitle} numberOfLines={2}>{openChapter?.title}</Text>
          </View>
          {loading || entries == null ? (
            loading ? <ActivityIndicator color={t.accent} style={{ marginTop: 48 }} /> : null
          ) : error ? (
            <View style={styles.errorWrap}>
              <Text style={styles.errorText}>{error}</Text>
              <Pressable style={styles.retryPill} onPress={() => openChapter && load(openChapter)}>
                <Text style={styles.retryText}>Retry</Text>
              </Pressable>
            </View>
          ) : (
            <ScrollView contentContainerStyle={styles.segmentContent} showsVerticalScrollIndicator={false}>
              {entries.length === 0 && <Text style={styles.segmentIntro}>No entries in this chapter.</Text>}
              {entries.map((entry, i) => (
                <View key={i} style={styles.hisnEntry}>
                  <Text style={styles.arabic}>{entry.arabic}</Text>
                  {entry.transliteration ? <Text style={styles.transliteration}>{entry.transliteration}</Text> : null}
                  <Text style={styles.meaning}>{entry.translation}</Text>
                </View>
              ))}
              <View style={{ height: 24 }} />
            </ScrollView>
          )}
        </SafeAreaView>
      </Modal>
    </View>
  );
}

function DhikrSegment() {
  const t = useTheme();
  const styles = useMemo(() => createStyles(t), [t]);
  const [presetId, setPresetId] = useState(DHIKR_PRESETS[0].id);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const preset = DHIKR_PRESETS.find((p) => p.id === presetId) ?? DHIKR_PRESETS[0];
  const count = counts[preset.id] ?? 0;

  return (
    <ScrollView contentContainerStyle={styles.segmentContent} showsVerticalScrollIndicator={false}>
      <Text style={styles.segmentIntro}>Tap the counter as you go. Progress is kept on this device.</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.presetRow}>
        {DHIKR_PRESETS.map((p) => {
          const active = p.id === preset.id;
          return (
            <Pressable key={p.id} style={[styles.presetChip, active && styles.presetChipActive]} onPress={() => setPresetId(p.id)}>
              <Text style={[styles.presetChipText, active && styles.presetChipTextActive]}>{p.transliteration}</Text>
            </Pressable>
          );
        })}
      </ScrollView>

      <View style={styles.dhikrCard}>
        <Text style={styles.dhikrArabic}>{preset.arabic}</Text>
        <Text style={styles.dhikrTranslit}>{preset.transliteration}</Text>
        <Text style={styles.dhikrMeaning}>{preset.meaning}</Text>

        <Pressable
          style={styles.dhikrTapArea}
          onPress={() => setCounts((c) => ({ ...c, [preset.id]: (c[preset.id] ?? 0) + 1 }))}
          accessibilityLabel="Count dhikr"
        >
          <Text style={styles.dhikrCount}>{count}</Text>
          <Text style={styles.dhikrTarget}>of {preset.target}</Text>
        </Pressable>

        <View style={styles.dhikrFooter}>
          <View style={styles.progressTrack}>
            <View style={[styles.progressFill, { width: `${Math.min(100, (count / preset.target) * 100)}%` }]} />
          </View>
          <Pressable onPress={() => setCounts((c) => ({ ...c, [preset.id]: 0 }))} hitSlop={8}>
            <Text style={styles.resetText}>Reset</Text>
          </Pressable>
        </View>
      </View>
      <View style={{ height: 20 }} />
    </ScrollView>
  );
}

function GuidesSegment() {
  const t = useTheme();
  const styles = useMemo(() => createStyles(t), [t]);
  return (
    <ScrollView contentContainerStyle={styles.segmentContent} showsVerticalScrollIndicator={false}>
      <Text style={styles.segmentIntro}>How to pray — rak'ahs, timings, and the postures of the prayer.</Text>
      {PRAYER_GUIDES.map((g) => (
        <Expandable key={g.id} title={`${g.prayer} — ${g.label}`}>
          <Text style={styles.guideLine}><Text style={styles.guideKey}>Rak'ahs: </Text>{g.count}</Text>
          <Text style={styles.guideLine}><Text style={styles.guideKey}>Time: </Text>{g.time}</Text>
          {g.note ? <Text style={styles.meaning}>{g.note}</Text> : null}
        </Expandable>
      ))}
      <Text style={[styles.segmentIntro, { marginTop: 12 }]}>The postures of the prayer</Text>
      {PRAYER_STEPS.map((s, i) => (
        <Expandable key={`${s.name}-${i}`} title={`${i + 1}. ${s.title}`}>
          {s.arabic ? <Text style={styles.arabic}>{s.arabic}</Text> : null}
          {s.transliteration ? <Text style={styles.transliteration}>{s.transliteration}</Text> : null}
          {s.meaning ? <Text style={styles.meaning}>{s.meaning}</Text> : null}
          {s.instruction ? <Text style={styles.meaning}>{s.instruction}</Text> : null}
        </Expandable>
      ))}
      <View style={{ height: 20 }} />
    </ScrollView>
  );
}

export function WorshipScreen() {
  const t = useTheme();
  const styles = useMemo(() => createStyles(t), [t]);
  const [segment, setSegment] = useState<Segment>('duas');
  const tabs: { id: Segment; label: string; icon: keyof typeof Ionicons.glyphMap }[] = [
    { id: 'duas', label: "Du'as", icon: 'heart-outline' },
    { id: 'hisn', label: 'Hisn', icon: 'shield-checkmark-outline' },
    { id: 'dhikr', label: 'Dhikr', icon: 'ellipse-outline' },
    { id: 'guides', label: 'Guides', icon: 'book-outline' },
  ];

  return (
    <SafeAreaView style={styles.root} edges={['top']}>
      <SectionHeader overline="WORSHIP" title="Daily practice" />

      <View style={styles.tabRow}>
        {tabs.map((tab) => {
          const active = tab.id === segment;
          return (
            <Pressable key={tab.id} style={[styles.tab, active && styles.tabActive]} onPress={() => setSegment(tab.id)}>
              <Ionicons name={tab.icon} size={15} color={active ? t.accent : t.text2} />
              <Text style={[styles.tabText, active && styles.tabTextActive]}>{tab.label}</Text>
            </Pressable>
          );
        })}
      </View>

      <View style={{ flex: 1 }}>
        {segment === 'duas' && <DuasSegment />}
        {segment === 'hisn' && <HisnSegment />}
        {segment === 'dhikr' && <DhikrSegment />}
        {segment === 'guides' && <GuidesSegment />}
      </View>
    </SafeAreaView>
  );
}

const createStyles = (t: ReturnType<typeof useTheme>) =>
  StyleSheet.create({
    root: { flex: 1, backgroundColor: 'transparent' },
    tabRow: { flexDirection: 'row', paddingHorizontal: 16, gap: 8, paddingBottom: 10, paddingTop: 2 },
    tab: {
      flexDirection: 'row', alignItems: 'center', gap: 6,
      height: 32, borderRadius: 9, paddingHorizontal: 13,
      borderWidth: 1, borderColor: t.line, backgroundColor: t.surface2,
    },
    tabActive: { backgroundColor: t.accentSoft12, borderColor: t.accent },
    tabText: { color: t.text2, fontSize: 11, fontFamily: t.fonts.uiSemiBold, letterSpacing: 0.3 },
    tabTextActive: { color: t.accent },
    segmentContent: { paddingHorizontal: 16, paddingTop: 8 },
    segmentIntro: { color: t.text2, fontSize: 12, marginBottom: 12, lineHeight: 17 },
    arabic: { color: t.text, fontSize: 20, lineHeight: 34, textAlign: 'right', writingDirection: 'rtl', fontFamily: t.fonts.arabic },
    transliteration: { color: t.text3, fontSize: 12, marginTop: 8, fontStyle: 'italic' },
    meaning: { color: t.text2, fontSize: 13, lineHeight: 19, marginTop: 8 },
    source: { color: t.text3, fontSize: 10.5, marginTop: 8 },
    hisnRow: {
      flexDirection: 'row', alignItems: 'center', gap: 12,
      paddingVertical: 10, paddingHorizontal: 8, borderRadius: 12,
      borderBottomWidth: StyleSheet.hairlineWidth, borderColor: t.line,
    },
    hisnId: { color: t.accent, fontSize: 12, fontFamily: t.fonts.uiSemiBold, width: 26, fontVariant: ['tabular-nums'] },
    hisnTitle: { flex: 1, color: t.text, fontSize: 13, textTransform: 'capitalize' },
    modalRoot: { flex: 1, backgroundColor: t.bg },
    modalHeader: {
      flexDirection: 'row', alignItems: 'center', padding: 8, gap: 8,
      borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: t.line,
    },
    ghost: { width: 40, height: 40, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
    modalTitle: { flex: 1, color: t.text, fontSize: 15, fontFamily: t.fonts.uiSemiBold, textTransform: 'capitalize' },
    hisnEntry: { borderBottomWidth: StyleSheet.hairlineWidth, borderColor: t.line, paddingVertical: 14 },
    errorWrap: { alignItems: 'center', paddingTop: 48, paddingHorizontal: 32, gap: 14 },
    errorText: { color: t.danger, fontSize: 13, textAlign: 'center' },
    retryPill: { borderWidth: 1, borderColor: t.lineStrong, borderRadius: 12, paddingHorizontal: 22, paddingVertical: 10 },
    retryText: { color: t.text, fontFamily: t.fonts.uiSemiBold },
    presetRow: { gap: 8, paddingBottom: 14 },
    presetChip: { height: 32, borderRadius: 9, paddingHorizontal: 14, justifyContent: 'center', borderWidth: 1, borderColor: t.line, backgroundColor: t.surface3 },
    presetChipActive: { backgroundColor: t.accentSoft12, borderColor: t.accent },
    presetChipText: { color: t.text2, fontSize: 11.5, fontFamily: t.fonts.uiSemiBold },
    presetChipTextActive: { color: t.accent },
    dhikrCard: {
      backgroundColor: t.surface, borderRadius: 18, borderWidth: StyleSheet.hairlineWidth,
      borderColor: t.line, padding: 20, alignItems: 'center',
    },
    dhikrArabic: { color: t.accent, fontSize: 26, textAlign: 'center', lineHeight: 46, fontFamily: t.fonts.arabic },
    dhikrTranslit: { color: t.text2, fontSize: 12.5, fontFamily: t.fonts.uiMedium, marginTop: 10 },
    dhikrMeaning: { color: t.text3, fontSize: 11.5, marginTop: 4, textAlign: 'center' },
    dhikrTapArea: { marginTop: 16, alignItems: 'center' },
    dhikrCount: { color: t.accent, fontSize: 70, fontFamily: t.fonts.uiBold, fontVariant: ['tabular-nums'], letterSpacing: -1 },
    dhikrTarget: { color: t.text3, fontSize: 12, marginTop: -4 },
    dhikrFooter: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 16, alignSelf: 'stretch' },
    progressTrack: { flex: 1, height: 6, borderRadius: 3, backgroundColor: t.surface3, overflow: 'hidden' },
    progressFill: { height: 6, backgroundColor: t.accent, borderRadius: 3 },
    resetText: { color: t.text2, fontSize: 12, fontFamily: t.fonts.uiMedium },
    guideLine: { color: t.text, fontSize: 13, marginTop: 4 },
    guideKey: { color: t.accent, fontFamily: t.fonts.uiSemiBold },
  });
