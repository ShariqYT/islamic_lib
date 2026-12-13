import { ScreenHeading } from '../components/ui';
/**
 * Screen 10 & Screen 11 — Daily Practice & Dhikr Counter Studio from IslamicLib Player UI Showcase:
 * - Screen 10: Header ("Daily Practice · Build a consistent habit of remembrance."),
 *   Category pill tabs (Dhikr | Duas | Qibla & Salah | Guides | Hijri | Hisn),
 *   4 Curated Daily Routine Cards (Morning Dhikr, Evening Dhikr, After Salah, Before Sleep).
 * - Screen 11: Dhikr Counter Studio with phrase pills, target switcher (33/99/100/1000),
 *   Arabic calligraphy, circular progress ring orb ("33 / 100") flanked by "−" (decrement)
 *   and "+" (increment) buttons, and circular Reset ("↻") button below.
 * - Precision Qibla Compass (no arrow/cardinal collision + manual heading calibration) & Hijri Calendar.
 */
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  AppState,
  Linking,
  FlatList,
  Modal,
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
import { HorizontalScrollRow } from '../components/HorizontalScrollRow';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useTheme } from '../theme/ThemeContext';
import { mix, withAlpha } from '../theme/tokens';
import { rawRequest } from '../api';
import { usePlayer } from '../player/PlayerContext';
import { normalizeDegrees, useCompassHeading } from '../useCompassHeading';
import { computePrayerTimes, prayerMethods, type PrayerMethod, type PrayerMadhab } from '../prayerTimes';
import duasJson from '../assets/duas.json';
import hisnIndexJson from '../assets/hisn-index.json';
import prayerGuidesJson from '../assets/prayer-guides.json';

type Segment = 'dhikr' | 'duas' | 'qibla' | 'guides' | 'hijri' | 'hisn' | 'reminders';

interface DuaItem {
  id: string;
  title: string;
  category: string;
  arabic: string;
  transliteration: string;
  meaning: string;
  source?: string;
}
interface HisnChapter {
  id: number;
  title: string;
}
interface HisnEntry {
  arabic: string;
  transliteration: string;
  translation: string;
  audio?: string | null;
}
interface PrayerGuide {
  id: string;
  prayer: string;
  label: string;
  count: number;
  time: string;
  note: string;
  kind: string;
}
interface PrayerStep {
  name: string;
  title: string;
  pose: string;
  arabic: string;
  transliteration: string;
  meaning: string;
  instruction: string;
}

const DUAS = duasJson as DuaItem[];
const HISN_CHAPTERS = hisnIndexJson as HisnChapter[];
const GUIDE_DATA = prayerGuidesJson as {
  prayerGuides?: PrayerGuide[];
  prayerSteps?: PrayerStep[];
};
const PRAYER_GUIDES = GUIDE_DATA.prayerGuides ?? [];
const PRAYER_STEPS = GUIDE_DATA.prayerSteps ?? [];

const DHIKR_PRESETS = [
  {
    id: 'subhanallah',
    arabic: 'سُبْحَانَ اللَّهِ',
    transliteration: 'Subḥānallāh',
    meaning: 'Glory be to Allah',
    target: 100,
  },
  {
    id: 'alhamdulillah',
    arabic: 'ٱلْحَمْدُ لِلَّهِ',
    transliteration: 'Alḥamdulillāh',
    meaning: 'All praise is for Allah',
    target: 100,
  },
  {
    id: 'allahu-akbar',
    arabic: 'ٱللَّهُ أَكْبَرُ',
    transliteration: 'Allāhu Akbar',
    meaning: 'Allah is the Greatest',
    target: 100,
  },
  {
    id: 'tahlil',
    arabic: 'لَا إِلَٰهَ إِلَّا ٱللَّهُ',
    transliteration: 'Lā ilāha illallāh',
    meaning: 'There is no god but Allah',
    target: 100,
  },
  {
    id: 'istighfar',
    arabic: 'أَسْتَغْفِرُ ٱللَّهَ',
    transliteration: 'Astaghfirullāh',
    meaning: "I seek Allah's forgiveness",
    target: 100,
  },
  {
    id: 'salawat',
    arabic: 'ٱللَّٰهُمَّ صَلِّ عَلَىٰ مُحَمَّدٍ',
    transliteration: "Allāhumma ṣalli 'alā Muḥammad",
    meaning: 'O Allah, bless Muhammad ﷺ',
    target: 100,
  },
];

const DAILY_ROUTINES = [
  {
    id: 'morning',
    title: 'Morning Dhikr',
    subtitle: '8 Remembrances · 5 min',
    icon: 'sunny' as const,
    colors: ['#f59e0b', '#78350f'] as [string, string],
    presetId: 'subhanallah',
  },
  {
    id: 'evening',
    title: 'Evening Dhikr',
    subtitle: '8 Remembrances · 5 min',
    icon: 'moon' as const,
    colors: ['#6366f1', '#1e1b4b'] as [string, string],
    presetId: 'alhamdulillah',
  },
  {
    id: 'salah',
    title: 'After Salah',
    subtitle: 'Essential adhkar · 3 min',
    icon: 'book' as const,
    colors: ['#0ea5e9', '#0c4a6e'] as [string, string],
    presetId: 'allahu-akbar',
  },
  {
    id: 'sleep',
    title: 'Before Sleep',
    subtitle: 'Selected adhkar · 4 min',
    icon: 'bed' as const,
    colors: ['#a855f7', '#3b0764'] as [string, string],
    presetId: 'istighfar',
  },
];

const DHIKR_STORAGE_KEY = 'il.dhikr_counts.v1';

function Expandable({ title, children }: { title: string; children: React.ReactNode }) {
  const t = useTheme();
  const expandStyles = useMemo(() => createExpandStyles(t), [t]);
  const [open, setOpen] = useState(false);
  return (
    <View style={expandStyles.wrap}>
      <Pressable
        style={expandStyles.header}
        onPress={() => setOpen((v) => !v)}
        accessibilityRole="button"
      >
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
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: t.line,
      borderRadius: 14,
      backgroundColor: t.surface,
      marginBottom: 8,
      overflow: 'hidden',
    },
    header: {
      paddingHorizontal: 14,
      paddingVertical: 13,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 10,
    },
    title: {
      color: t.text,
      fontSize: 13,
      fontFamily: t.fonts.uiSemiBold,
      flex: 1,
      letterSpacing: -0.1,
    },
    body: {
      paddingHorizontal: 14,
      paddingBottom: 14,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderColor: t.line,
      paddingTop: 12,
    },
  });

function DhikrSegment({ onNavigateTab }: { onNavigateTab?: (route: string) => void }) {
  const t = useTheme();
  const styles = useMemo(() => createStyles(t), [t]);
  const [presetId, setPresetId] = useState(DHIKR_PRESETS[0]!.id);
  const [counts, setCounts] = useState<Record<string, number>>({ subhanallah: 33 });
  const [customTarget, setCustomTarget] = useState<number>(100);
  const [studioModalOpen, setStudioModalOpen] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem(DHIKR_STORAGE_KEY)
      .then((raw) => {
        if (raw) {
          const parsed = JSON.parse(raw) as Record<string, number>;
          if (parsed && typeof parsed === 'object') setCounts(parsed);
        }
      })
      .catch(() => {});
  }, []);

  const updateCount = useCallback((id: string, delta: number | 'reset') => {
    setCounts((prev) => {
      const curr = prev[id] ?? 0;
      const nextVal = delta === 'reset' ? 0 : Math.max(0, curr + delta);
      const next = { ...prev, [id]: nextVal };
      AsyncStorage.setItem(DHIKR_STORAGE_KEY, JSON.stringify(next)).catch(() => {});
      return next;
    });
  }, []);

  const preset = DHIKR_PRESETS.find((p) => p.id === presetId) ?? DHIKR_PRESETS[0]!;
  const count = counts[preset.id] ?? 0;
  const target = customTarget || preset.target;

  const renderCounterStudio = (inModal = false) => (
    <View style={[styles.dhikrStudioCard, inModal && { borderWidth: 0, backgroundColor: 'transparent' }]}>
      {/* Phrase Pills (Screen 11) — wrapped cleanly so they never overflow */}
      <View style={styles.presetRow}>
        {DHIKR_PRESETS.map((p) => {
          const active = p.id === preset.id;
          return (
            <Pressable
              key={p.id}
              style={[
                styles.presetChip,
                {
                  backgroundColor: active ? t.accent : t.surface2,
                  borderColor: active ? t.accent : t.lineStrong,
                },
              ]}
              onPress={() => setPresetId(p.id)}
            >
              <Text
                style={{
                  color: active ? '#ffffff' : t.text2,
                  fontSize: 11.5,
                  fontFamily: active ? t.fonts.uiBold : t.fonts.uiMedium,
                }}
              >
                {p.transliteration}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {/* Target Goal Selector: 33 | 99 | 100 | 1000 */}
      <View style={styles.targetSwitchRow}>
        {[33, 99, 100, 1000].map((goal) => {
          const active = target === goal;
          return (
            <Pressable
              key={goal}
              onPress={() => setCustomTarget(goal)}
              style={[
                styles.targetChip,
                {
                  backgroundColor: active ? t.accentSoft12 : 'transparent',
                  borderColor: active ? t.accent : t.line,
                },
              ]}
            >
              <Text
                style={{
                  color: active ? t.accent : t.text3,
                  fontSize: 11,
                  fontFamily: t.fonts.uiBold,
                }}
              >
                /{goal}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {/* Arabic Calligraphy + Transliteration + Meaning */}
      <Text style={styles.dhikrArabic}>{preset.arabic}</Text>
      <Text style={styles.dhikrTranslit}>{preset.transliteration}</Text>
      <Text style={styles.dhikrMeaning}>{preset.meaning}</Text>

      {/* Screen 11 Counter Row: [ − ]   ( 33 / 100 )   [ + ] */}
      <View style={styles.counterControlRow}>
        {/* Decrement (−) Button */}
        <Pressable
          onPress={() => updateCount(preset.id, -1)}
          disabled={count <= 0}
          style={({ pressed }) => [
            styles.stepCircleBtn,
            {
              backgroundColor: t.surface2,
              borderColor: t.lineStrong,
              opacity: count <= 0 ? 0.35 : pressed ? 0.8 : 1,
            },
          ]}
          accessibilityLabel="Decrease dhikr count by 1"
        >
          <Ionicons name="remove" size={22} color={t.text} />
        </Pressable>

        {/* Center Glowing Progress Ring Orb */}
        <Pressable
          onPress={() => updateCount(preset.id, 1)}
          style={({ pressed }) => [
            styles.orbOuter,
            {
              borderColor: withAlpha(t.accent, 0.55),
              shadowColor: t.accent,
              transform: [{ scale: pressed ? 0.96 : 1 }],
            },
          ]}
          accessibilityLabel="Increment dhikr count"
        >
          <LinearGradient
            colors={[withAlpha(t.accent, 0.25), t.surface, t.bgElev]}
            style={styles.orbInner}
          >
            <View
              style={[
                styles.orbProgressArc,
                { borderColor: t.accent },
              ]}
            />
            <Text style={[styles.dhikrCount, { color: t.text, fontFamily: t.fonts.uiBold }]}>
              {count}
            </Text>
            <Text style={[styles.dhikrTarget, { color: t.text2, fontFamily: t.fonts.uiMedium }]}>
              /{target}
            </Text>
          </LinearGradient>
        </Pressable>

        {/* Increment (+) Button */}
        <Pressable
          onPress={() => updateCount(preset.id, 1)}
          style={({ pressed }) => [
            styles.stepCircleBtn,
            {
              backgroundColor: t.accentSoft12,
              borderColor: withAlpha(t.accent, 0.5),
              opacity: pressed ? 0.8 : 1,
            },
          ]}
          accessibilityLabel="Increase dhikr count by 1"
        >
          <Ionicons name="add" size={22} color={t.accent} />
        </Pressable>
      </View>

      {/* Reset Button (↻) at Bottom */}
      <Pressable
        onPress={() => updateCount(preset.id, 'reset')}
        style={({ pressed }) => [
          styles.resetCircleBtn,
          {
            backgroundColor: t.surface2,
            borderColor: t.lineStrong,
            opacity: pressed ? 0.75 : 1,
          },
        ]}
        accessibilityLabel="Reset dhikr counter"
      >
        <Ionicons name="refresh" size={18} color={t.text2} />
      </Pressable>
    </View>
  );

  return (
    <ScrollView contentContainerStyle={styles.segmentContent} showsVerticalScrollIndicator={false}>
      {/* Screen 10: 4 Curated Daily Routine Cards */}
      <View style={styles.routineList}>
        {DAILY_ROUTINES.map((item) => (
          <Pressable
            key={item.id}
            onPress={() => {
              setPresetId(item.presetId);
              setStudioModalOpen(true);
            }}
            style={({ pressed }) => [
              styles.routineCard,
              {
                backgroundColor: t.surface,
                borderColor: t.lineStrong,
              },
              pressed && { opacity: 0.88 },
            ]}
          >
            <LinearGradient colors={item.colors} style={styles.routineIconTile}>
              <Ionicons name={item.icon} size={22} color="#ffffff" />
            </LinearGradient>

            <View style={{ flex: 1 }}>
              <Text style={[styles.routineTitle, { color: t.text, fontFamily: t.fonts.uiBold }]}>
                {item.title}
              </Text>
              <Text style={[styles.routineSub, { color: t.text2, fontFamily: t.fonts.ui }]}>
                {item.subtitle}
              </Text>
            </View>

            <View style={[styles.routinePlayBtn, { backgroundColor: t.accent }]}>
              <Ionicons name="play" size={14} color="#ffffff" style={{ marginLeft: 1.5 }} />
            </View>
          </Pressable>
        ))}
      </View>

      {/* Inline Screen 11 Dhikr Counter Studio */}
      <View style={styles.sectionDividerRow}>
        <Text style={[styles.sectionSubTitle, { color: t.text, fontFamily: t.fonts.uiBold }]}>
          Dhikr Counter Studio
        </Text>
        <Pressable onPress={() => setStudioModalOpen(true)} hitSlop={8}>
          <Text style={{ color: t.accent, fontSize: 12, fontFamily: t.fonts.uiSemiBold }}>
            Full Screen ↗
          </Text>
        </Pressable>
      </View>

      {renderCounterStudio(false)}

      {/* Screen 11 Full-Screen Dhikr Counter Modal */}
      <Modal
        visible={studioModalOpen}
        animationType="slide"
        onRequestClose={() => setStudioModalOpen(false)}
        statusBarTranslucent
      >
        <SafeAreaView style={[styles.modalRoot, { backgroundColor: t.bg }]} edges={['top', 'bottom']}>
          <View style={styles.modalHeader}>
            <Pressable
              onPress={() => setStudioModalOpen(false)}
              hitSlop={12}
              style={styles.ghost}
            >
              <Ionicons name="chevron-back" size={22} color={t.text} />
            </Pressable>
            <Text style={[styles.modalTitle, { textAlign: 'center', marginRight: 40 }]}>
              Daily Practice
            </Text>
          </View>
          <ScrollView contentContainerStyle={{ padding: 20 }}>
            {renderCounterStudio(true)}
          </ScrollView>
        </SafeAreaView>
      </Modal>

      <View style={{ height: 24 }} />
    </ScrollView>
  );
}

function QiblaSalahSegment() {
  const t = useTheme();
  const styles = useMemo(() => createStyles(t), [t]);
  // Live magnetometer heading + a Qibla bearing computed from the real position.
  // Both used to be constants, which is why the needle never moved.
  const compass = useCompassHeading(true);
  const { heading, qiblaBearing, relativeAngle, status: compassStatus } = compass;
  const [manualOffset, setManualOffset] = useState(0);
  // A manual offset lets the user correct a phone with a skewed magnetometer
  // without lying about the sensor reading itself.
  const dialAngle = normalizeDegrees(relativeAngle + manualOffset);
  const cardinal = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'][
    Math.round(qiblaBearing / 45) % 8
  ];

  const settingsChanged = useRef(false);
  const [method, setMethod] = useState<PrayerMethod>('MuslimWorldLeague');
  const [madhab, setMadhab] = useState<PrayerMadhab>('hanafi');
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    let active = true;
    AsyncStorage.getItem('worship.prayerSettings').then(value => {
      if (!active || !value || settingsChanged.current) return;
      try {
        const saved = JSON.parse(value);
        if (prayerMethods.some(item => item.id === saved.method)) setMethod(saved.method);
        if (saved.madhab === 'hanafi' || saved.madhab === 'shafi') setMadhab(saved.madhab);
      } catch { /* Ignore corrupt preferences. */ }
    }).catch(() => {});
    const timer = setInterval(() => setNow(new Date()), 60_000);
    const appState = AppState.addEventListener('change', state => { if (state === 'active') setNow(new Date()); });
    return () => { active = false; clearInterval(timer); appState.remove(); };
  }, []);
  const chooseSettings = (nextMethod: PrayerMethod, nextMadhab: PrayerMadhab) => {
    settingsChanged.current = true;
    setMethod(nextMethod);
    setMadhab(nextMadhab);
    void AsyncStorage.setItem('worship.prayerSettings', JSON.stringify({ method: nextMethod, madhab: nextMadhab })).catch(() => {});
  };
  const schedule = useMemo(() => {
    if (!compass.position) return null;
    try { return computePrayerTimes(compass.position.latitude, compass.position.longitude, now, method, madhab); }
    catch { return null; }
  }, [compass.position, now, method, madhab]);
  const salahRows = [
    { name: 'Fajr', key: 'fajr' as const, arabic: 'الفجر', icon: 'partly-sunny-outline' as const },
    { name: 'Sunrise', key: 'sunrise' as const, arabic: 'الشروق', icon: 'sunny-outline' as const },
    { name: 'Dhuhr', key: 'dhuhr' as const, arabic: 'الظهر', icon: 'sunny' as const },
    { name: 'Asr', key: 'asr' as const, arabic: 'العصر', icon: 'cloud-outline' as const },
    { name: 'Maghrib', key: 'maghrib' as const, arabic: 'المغرب', icon: 'moon-outline' as const },
    { name: 'Isha', key: 'isha' as const, arabic: 'العشاء', icon: 'moon' as const },
  ];
  const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'device time zone';
  const locationText = compass.position
    ? `${compass.position.latitude.toFixed(4)}°, ${compass.position.longitude.toFixed(4)}° · ${compass.position.approximate ? 'Approximate permission · ' : ''}${compass.position.accuracyMetres != null && Number.isFinite(compass.position.accuracyMetres) ? `±${Math.round(compass.position.accuracyMetres)} m` : 'accuracy unavailable'}`
    : 'Location unavailable';

  return (
    <ScrollView contentContainerStyle={styles.segmentContent} showsVerticalScrollIndicator={false}>
      {/* Precision Qibla Compass Card (No arrow/letter collision) */}
      <View
        style={[
          styles.qiblaCard,
          { backgroundColor: t.surface, borderColor: t.lineStrong },
        ]}
      >
        <Text style={[styles.qiblaTitle, { color: t.text, fontFamily: t.fonts.uiBold }]}>
          Qibla Compass
        </Text>
        <Text style={[styles.qiblaSub, { color: t.text2, fontFamily: t.fonts.ui }]}>
          Ka&apos;bah Bearing:{' '}
          <Text style={{ color: t.accent, fontFamily: t.fonts.uiBold }}>
            {compass.distanceMetres != null ? `${Math.round(qiblaBearing)}° ${cardinal}` : 'Location required'}
          </Text>{' '}
          · Device Heading: {compassStatus === 'ready' ? `${Math.round(heading)}°` : 'Unavailable'}
          {compass.distanceMetres != null
            ? ` · ${Math.round(compass.distanceMetres / 1000).toLocaleString()} km`
            : ''}
        </Text>
        <Text style={{ color: t.text2, fontSize: 12, marginTop: 6 }}>Location: {locationText}</Text>
        {compass.position && <Text style={{ color: t.text3, fontSize: 11, marginTop: 3 }}>Fix received {new Date(compass.position.timestamp).toLocaleTimeString()}. Same location is used for prayer times. Refresh after travelling. Calculations are on-device; system location services may use network providers.</Text>}
        {compassStatus !== 'ready' && (
          <Text style={{ color: t.text3, fontSize: 11, marginTop: 4 }}>
            {compassStatus === 'no-sensor'
              ? 'No compass reading is available. Move the phone slowly, calibrate it, and retry. The location-based bearing is still shown.'
              : compassStatus === 'locating'
                ? 'Reading compass and location — hold the phone flat and away from metal.'
                : compassStatus === 'permission-denied'
                  ? 'Location permission is required. Enable precise location in Android settings.'
                  : 'Could not get a location fix. Enable location services and retry.'}
          </Text>
        )}

        {compassStatus === 'ready' && (
          <Text style={{ color: t.text3, fontSize: 11, marginTop: 4 }}>
            {compass.magneticOnly ? 'Magnetic north only; local declination may affect accuracy. ' : ''}
            {compass.accuracy == null || compass.accuracy < 2
              ? 'Accuracy may be low. Move your phone in a figure eight, hold it flat, and stay away from metal and magnets.'
              : 'Hold the phone flat and away from metal and magnets.'}
          </Text>
        )}
        <Pressable onPress={compass.retry} accessibilityRole="button" style={{ minHeight: 48, justifyContent: 'center' }}>
          <Text style={{ color: t.accent }}>{compassStatus === 'locating' ? 'Retry location and compass' : 'Refresh location and compass'}</Text>
        </Pressable>
        {compassStatus === 'permission-denied' && <Pressable onPress={() => void Linking.openSettings().catch(() => {})} accessibilityRole="button" style={{ minHeight: 48, justifyContent: 'center' }}><Text style={{ color: t.accent }}>Open app settings</Text></Pressable>}

        {/* Outer Compass Dial (230x230) */}
        <View
          style={[
            styles.compassDial,
            compassStatus !== 'ready' && { opacity: 0.3 },
            {
              borderColor: withAlpha(t.accent, 0.45),
              backgroundColor: t.bgElev,
            },
          ]}
        >
          {/* Cardinal marks rotate with north, while the arrow points to Qibla. */}
          <View pointerEvents="none" style={{ position: 'absolute', width: 220, height: 220, alignItems: 'center', justifyContent: 'center', transform: [{ rotate: `${-heading}deg` }] }}>
            <Text style={[styles.cardinalN, { color: t.accent, fontFamily: t.fonts.uiBold }]}>N</Text>
            <Text style={[styles.cardinalE, { color: t.text2, fontFamily: t.fonts.uiBold }]}>E</Text>
            <Text style={[styles.cardinalS, { color: t.text2, fontFamily: t.fonts.uiBold }]}>S</Text>
            <Text style={[styles.cardinalW, { color: t.text2, fontFamily: t.fonts.uiBold }]}>W</Text>
          </View>

          {/* Inner Track Ring */}
          <View
            style={[
              styles.compassInnerRing,
              { borderColor: t.lineStrong },
            ]}
          >
            {/* Rotating Needle Container (strictly inside inner ring so it never touches N/E/S/W) */}
            <View
              style={[
                styles.needleContainer,
                { transform: [{ rotate: `${dialAngle}deg` }] },
              ]}
            >
              {/* Ka'bah tip badge */}
              <View style={[styles.kabahBadge, { borderColor: '#facc15' }]}>
                <View style={styles.kabahGoldBand} />
              </View>
              {/* North/Qibla pointer shaft */}
              <View style={[styles.needleNorth, { backgroundColor: t.accent }]} />
              {/* Center Pivot */}
              <View style={[styles.needlePivot, { backgroundColor: t.accent, borderColor: t.bg }]} />
              {/* South counterweight */}
              <View style={[styles.needleSouth, { backgroundColor: withAlpha(t.text3, 0.4) }]} />
            </View>
          </View>
        </View>

        {/* Manual Heading Calibration Controls */}
        <Text style={{ color: t.text3, fontSize: 11, marginTop: 10 }}>
          Calibrate Phone / Desk Heading
        </Text>
        <View style={styles.headingBtnRow}>
          {[
            { label: '-15°', delta: -15 },
            { label: '-1°', delta: -1 },
            { label: '0° N', delta: 'reset' as const },
            { label: '+1°', delta: 1 },
            { label: '+15°', delta: 15 },
          ].map((btn) => (
            <Pressable
              key={btn.label}
              onPress={() =>
                setManualOffset((current) =>
                  btn.delta === 'reset' ? 0 : normalizeDegrees(current + btn.delta),
                )
              }
              style={[
                styles.headingStepBtn,
                { backgroundColor: t.surface2, borderColor: t.lineStrong },
              ]}
            >
              <Text style={{ color: t.text, fontSize: 11.5, fontFamily: t.fonts.uiSemiBold }}>
                {btn.label}
              </Text>
            </Pressable>
          ))}
        </View>
      </View>

      {/* Prayer calculations use the very same fresh location as the Qibla bearing. */}
      <View style={styles.sectionDividerRow}>
        <Text style={[styles.sectionSubTitle, { color: t.text, fontFamily: t.fonts.uiBold }]}>Daily Salah Schedule</Text>
      </View>
      <Text style={{ color: t.text2, fontSize: 12, marginBottom: 6 }}>Location: {locationText}</Text>
      <Text style={{ color: t.text2, fontSize: 12, marginBottom: 6 }}>
        {now.toLocaleDateString()} · {timezone} · Times use your device time zone.
      </Text>
      <Text style={{ color: t.text2, fontSize: 12, marginBottom: 6 }}>Calculation method: {prayerMethods.find(item => item.id === method)?.label}</Text>
      <HorizontalScrollRow contentContainerStyle={{ gap: 8, paddingBottom: 8 }}>
        {prayerMethods.map(item => <Pressable key={item.id} onPress={() => chooseSettings(item.id, madhab)} accessibilityRole="button" accessibilityState={{ selected: item.id === method }} style={{ minHeight: 48, justifyContent: 'center', paddingHorizontal: 12, borderRadius: 12, backgroundColor: item.id === method ? t.accentSoft12 : t.surface, borderWidth: 1, borderColor: item.id === method ? t.accent : t.line }}><Text style={{ color: item.id === method ? t.accent : t.text2 }}>{item.label}</Text></Pressable>)}
      </HorizontalScrollRow>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 8 }}>
        {(['hanafi', 'shafi'] as const).map(item => <Pressable key={item} onPress={() => chooseSettings(method, item)} accessibilityRole="button" accessibilityState={{ selected: madhab === item }} style={{ minHeight: 48, justifyContent: 'center', paddingHorizontal: 12, borderRadius: 12, backgroundColor: madhab === item ? t.accentSoft12 : t.surface, borderWidth: 1, borderColor: madhab === item ? t.accent : t.line }}><Text style={{ color: madhab === item ? t.accent : t.text2 }}>{item === 'hanafi' ? 'Hanafi Asr' : 'Standard Asr'}</Text></Pressable>)}
      </View>
      <Text style={{ color: t.text3, fontSize: 11, marginBottom: 8 }}>Calculated estimates; select your local calculation method and verify with your mosque, especially at high latitudes.</Text>
      {!schedule && <Text style={{ color: t.text2, fontSize: 12, marginBottom: 8 }}>{compass.position ? 'Prayer times could not be calculated for this location.' : 'Prayer times are unavailable until a location fix is obtained.'}</Text>}
      {salahRows.map((row) => (
        <View
          key={row.name}
          style={[
            styles.salahRow,
            { backgroundColor: t.surface, borderColor: t.line },
          ]}
        >
          <Ionicons name={row.icon} size={18} color={t.accent} />
          <Text style={[styles.salahName, { color: t.text, fontFamily: t.fonts.uiSemiBold }]}>
            {row.name}
          </Text>
          <Text style={[styles.salahArabic, { color: t.text3, fontFamily: t.fonts.arabic }]}>
            {row.arabic}
          </Text>
          <Text style={[styles.salahTime, { color: t.accent, fontFamily: t.fonts.uiBold }]}>
            {schedule?.[row.key] ? schedule[row.key]!.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) : 'Unavailable'}
          </Text>
        </View>
      ))}
      <View style={{ height: 24 }} />
    </ScrollView>
  );
}

function HijriSegment() {
  const t = useTheme();
  const styles = useMemo(() => createStyles(t), [t]);
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 60_000);
    const appState = AppState.addEventListener('change', state => { if (state === 'active') setNow(new Date()); });
    return () => { clearInterval(timer); appState.remove(); };
  }, []);
  const hijriFormatted = useMemo(() => {
    try {
      const formatter = new Intl.DateTimeFormat('en-TN-u-ca-islamic-umalqura', { day: 'numeric', month: 'long', year: 'numeric' });
      return formatter.resolvedOptions().calendar === 'islamic-umalqura' ? formatter.format(now) : 'Hijri date unavailable on this device';
    } catch {
      return 'Hijri date unavailable on this device';
    }
  }, [now]);

  const events = [
    { name: 'Ayyam al-Beed (White Days)', date: '13–15 of every Hijri month', note: 'Recommended Sunnah fasting days' },
    { name: 'Start of Rajab', date: '1 Rajab', note: 'One of the four sacred months' },
    { name: 'Laylat al-Miraj', date: '27 Rajab', note: 'Night Journey & Ascension' },
    { name: 'Mid-Sha’ban', date: '15 Sha’ban', note: 'Preparation for blessed Ramadan' },
    { name: 'First of Ramadan', date: '1 Ramadan', note: 'Month of fasting & Qur’an revelation' },
    { name: 'Eid al-Fitr', date: '1 Shawwal', note: 'Festival of Breaking the Fast' },
    { name: 'Day of Arafah', date: '9 Dhu al-Hijjah', note: 'Fasting expiates two years of sins' },
    { name: 'Eid al-Adha', date: '10 Dhu al-Hijjah', note: 'Festival of Sacrifice' },
  ];

  return (
    <ScrollView contentContainerStyle={styles.segmentContent} showsVerticalScrollIndicator={false}>
      <LinearGradient
        colors={[withAlpha(t.accent, 0.24), t.surface]}
        style={[styles.hijriHeroCard, { borderColor: withAlpha(t.accent, 0.45) }]}
      >
        <Text style={{ color: t.accent, fontSize: 11, fontFamily: t.fonts.uiBold, letterSpacing: 1 }}>
          TODAY IN HIJRI CALENDAR
        </Text>
        <Text style={{ color: t.text, fontSize: 22, fontFamily: t.fonts.uiBold, marginTop: 4 }}>
          {hijriFormatted}
        </Text>
        <Text style={{ color: t.text2, fontSize: 12, marginTop: 4 }}>
          Umm al-Qura lunar calculation · Sunnah fasting on Mondays, Thursdays &amp; 13th–15th White Days
        </Text>
      </LinearGradient>

      <Text style={[styles.sectionSubTitle, { color: t.text, fontFamily: t.fonts.uiBold, marginVertical: 10 }]}>
        Key Islamic Dates &amp; Observances
      </Text>
      {events.map((ev) => (
        <View
          key={ev.name}
          style={[
            styles.salahRow,
            { backgroundColor: t.surface, borderColor: t.line, flexDirection: 'column', alignItems: 'flex-start', gap: 3 },
          ]}
        >
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignSelf: 'stretch' }}>
            <Text style={{ color: t.text, fontSize: 13.5, fontFamily: t.fonts.uiBold }}>{ev.name}</Text>
            <Text style={{ color: t.accent, fontSize: 11.5, fontFamily: t.fonts.uiSemiBold }}>{ev.date}</Text>
          </View>
          <Text style={{ color: t.text2, fontSize: 12 }}>{ev.note}</Text>
        </View>
      ))}
      <View style={{ height: 24 }} />
    </ScrollView>
  );
}

function DuasSegment() {
  const t = useTheme();
  const styles = useMemo(() => createStyles(t), [t]);
  return (
    <ScrollView contentContainerStyle={styles.segmentContent} showsVerticalScrollIndicator={false}>
      <Text style={styles.segmentIntro}>Du&apos;as from the Qur&apos;an and Sunnah — tap to expand.</Text>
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

  const load = useCallback(async (chap: HisnChapter) => {
    setLoading(true);
    setError(null);
    try {
      const { status, text } = await rawRequest('GET', `/api/worship/hisn/${chap.id}`);
      if (status !== 200) {
        throw new Error(
          status === 502
            ? 'The external Hisn al-Muslim collection is temporarily unavailable.'
            : `Could not load this chapter (${status}).`,
        );
      }
      const entriesJson = JSON.parse(text)?.entries ?? [];
      setEntries(
        entriesJson.map((o: any) => ({
          arabic: String(o.ARABIC_TEXT ?? ''),
          transliteration: String(o.TRANSLITERATION ?? o.TRANSLIT ?? ''),
          translation: String(o.TRANSLATION ?? o.LANG_ID ?? ''),
          audio: o.AUDIO && o.AUDIO !== 'null' ? String(o.AUDIO) : null,
        })),
      );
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
        initialNumToRender={12}
        maxToRenderPerBatch={12}
        windowSize={9}
        removeClippedSubviews
        ListHeaderComponent={
          <Text style={styles.segmentIntro}>
            Hisn al-Muslim — 132 chapters of fortified supplications.
          </Text>
        }
        renderItem={({ item }) => (
          <Pressable
            style={styles.hisnRow}
            onPress={() => {
              setOpenChapter(item);
              setEntries(null);
            }}
          >
            <Text style={styles.hisnId}>{item.id}</Text>
            <Text style={styles.hisnTitle} numberOfLines={2}>
              {item.title}
            </Text>
            <Ionicons name="chevron-forward" size={16} color={t.text3} />
          </Pressable>
        )}
      />

      <Modal
        visible={openChapter != null}
        animationType="slide"
        onRequestClose={() => setOpenChapter(null)}
        statusBarTranslucent
      >
        <SafeAreaView style={styles.modalRoot} edges={['top', 'bottom']}>
          <View style={styles.modalHeader}>
            <Pressable
              onPress={() => setOpenChapter(null)}
              hitSlop={12}
              style={styles.ghost}
              accessibilityLabel="Close"
            >
              <Ionicons name="chevron-back" size={24} color={t.text} />
            </Pressable>
            <Text style={styles.modalTitle} numberOfLines={2}>
              {openChapter?.title}
            </Text>
          </View>
          {loading || entries == null ? (
            loading ? <ActivityIndicator color={t.accent} style={{ marginTop: 48 }} /> : null
          ) : error ? (
            <View style={styles.errorWrap}>
              <Text style={styles.errorText}>{error}</Text>
              <Pressable
                style={styles.retryPill}
                onPress={() => openChapter && load(openChapter)}
              >
                <Text style={styles.retryText}>Retry</Text>
              </Pressable>
            </View>
          ) : (
            <ScrollView
              contentContainerStyle={styles.segmentContent}
              showsVerticalScrollIndicator={false}
            >
              {entries.length === 0 && (
                <Text style={styles.segmentIntro}>No entries in this chapter.</Text>
              )}
              {entries.map((entry, i) => (
                <View key={i} style={styles.hisnEntry}>
                  <Text style={styles.arabic}>{entry.arabic}</Text>
                  {entry.transliteration ? (
                    <Text style={styles.transliteration}>{entry.transliteration}</Text>
                  ) : null}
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

function GuidesSegment() {
  const t = useTheme();
  const styles = useMemo(() => createStyles(t), [t]);
  return (
    <ScrollView contentContainerStyle={styles.segmentContent} showsVerticalScrollIndicator={false}>
      <Text style={styles.segmentIntro}>
        How to pray — rak&apos;ahs, timings, and the postures of the prayer.
      </Text>
      {PRAYER_GUIDES.map((g) => (
        <Expandable key={g.id} title={`${g.prayer} — ${g.label}`}>
          <Text style={styles.guideLine}>
            <Text style={styles.guideKey}>Rak&apos;ahs: </Text>
            {g.count}
          </Text>
          <Text style={styles.guideLine}>
            <Text style={styles.guideKey}>Time: </Text>
            {g.time}
          </Text>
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

type LocalPracticeReminder = { id: string; title: string; time: string; days: number[]; kind: string; note: string; enabled: boolean };
const LOCAL_REMINDERS_KEY = 'il.practice_reminders.v1';
const REMINDER_PRESETS = [
  { title: 'Morning adhkar', kind: 'DHIKR', time: '06:00', days: [], note: 'Start the day with remembrance.' },
  { title: "Daily Qur'an reading", kind: 'QURAN', time: '21:00', days: [], note: 'Pick up where you left off — even a few verses.' },
  { title: 'Surah Al-Kahf', kind: 'QURAN', time: '10:00', days: [5], note: 'Read Surah Al-Kahf on Friday.' },
  { title: 'Evening adhkar', kind: 'DHIKR', time: '18:30', days: [], note: 'Wind down with the evening remembrances.' },
  { title: 'A nasheed break', kind: 'NASHEED', time: '13:00', days: [1, 2, 3, 4, 5], note: 'Take five minutes for a calming nasheed.' },
];
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function RemindersSegment() {
  const t = useTheme();
  const [reminders, setReminders] = useState<LocalPracticeReminder[]>([]);
  const [ready, setReady] = useState(false);
  const [title, setTitle] = useState('');
  const [time, setTime] = useState('06:00');
  const [kind, setKind] = useState('DHIKR');
  const [note, setNote] = useState('');
  const [days, setDays] = useState<number[]>([]);
  const [now, setNow] = useState(() => new Date());
  const fired = useRef(new Set<string>());

  useEffect(() => {
    let active = true;
    AsyncStorage.getItem(LOCAL_REMINDERS_KEY).then((raw) => {
      if (!active) return;
      try {
        const parsed = raw ? JSON.parse(raw) : [];
        if (Array.isArray(parsed)) setReminders(parsed.filter((item) => item && typeof item.id === 'string' && typeof item.title === 'string' && /^\d{2}:\d{2}$/.test(item.time)));
      } catch { /* Ignore a corrupt reminder store. */ }
      setReady(true);
    }).catch(() => { if (active) setReady(true); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (ready) void AsyncStorage.setItem(LOCAL_REMINDERS_KEY, JSON.stringify(reminders)).catch(() => {});
  }, [ready, reminders]);

  const checkDue = useCallback(() => {
    const current = new Date();
    setNow(current);
    const day = current.getDay();
    const hhmm = `${String(current.getHours()).padStart(2, '0')}:${String(current.getMinutes()).padStart(2, '0')}`;
    const dateKey = `${current.getFullYear()}-${current.getMonth()}-${current.getDate()}`;
    const due = reminders.filter((reminder) => {
      const key = `${reminder.id}:${dateKey}`;
      const matches = reminder.enabled && reminder.time === hhmm && (reminder.days.length === 0 || reminder.days.includes(day));
      if (matches && !fired.current.has(key)) { fired.current.add(key); return true; }
      return false;
    });
    if (due.length) Alert.alert(due.length === 1 ? due[0]!.title : 'Practice reminders', due.map((item) => item.note || item.title).join('\n\n'));
  }, [reminders]);

  useEffect(() => {
    const timer = setInterval(checkDue, 15_000);
    const subscription = AppState.addEventListener('change', (state) => { if (state === 'active') checkDue(); });
    return () => { clearInterval(timer); subscription.remove(); };
  }, [checkDue]);

  const addReminder = (preset?: typeof REMINDER_PRESETS[number]) => {
    const nextTitle = (preset?.title ?? title).trim();
    const nextTime = preset?.time ?? time;
    if (!nextTitle) { Alert.alert('Add a reminder title', 'Give this practice reminder a name.'); return; }
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(nextTime)) { Alert.alert('Check the time', 'Enter a time in 24-hour format, for example 06:30.'); return; }
    setReminders((previous) => [{
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      title: nextTitle,
      time: nextTime,
      days: [...(preset?.days ?? days)],
      kind: preset?.kind ?? kind,
      note: preset?.note ?? note.trim(),
      enabled: true,
    }, ...previous]);
    setTitle(''); setNote('');
  };

  const nextLabel = (reminder: LocalPracticeReminder) => {
    const [hour, minute] = reminder.time.split(':').map(Number);
    for (let offset = 0; offset < 8; offset += 1) {
      const candidate = new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset, hour, minute, 0, 0);
      if (candidate.getTime() <= now.getTime()) continue;
      if (reminder.days.length === 0 || reminder.days.includes(candidate.getDay())) return `${WEEKDAYS[candidate.getDay()]} · ${reminder.time}`;
    }
    return '—';
  };

  return (
    <ScrollView contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 28, gap: 12 }} showsVerticalScrollIndicator={false}>
      <View style={{ padding: 16, borderRadius: 18, borderWidth: 1, borderColor: t.line, backgroundColor: t.surface }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <View style={{ width: 42, height: 42, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: t.accentSoft12 }}><Ionicons name="notifications-outline" size={20} color={t.accent} /></View>
          <View style={{ flex: 1 }}><Text style={{ color: t.text, fontSize: 15, fontFamily: t.fonts.uiBold }}>Practice reminders</Text><Text style={{ color: t.text2, fontSize: 11, marginTop: 3 }}>Reminders appear while IslamicLib is open.</Text></View>
        </View>
        <View style={{ marginTop: 14, padding: 10, borderRadius: 12, backgroundColor: t.bgElev }}><Text style={{ color: t.text3, fontSize: 10.5, lineHeight: 15 }}>These device reminders do not require an account. Android does not deliver them while the app is closed.</Text></View>
      </View>

      <View style={{ gap: 8 }}>
        <Text style={{ color: t.accent, fontSize: 9.5, fontFamily: t.fonts.uiBold, letterSpacing: 1 }}>QUICK START</Text>
        <HorizontalScrollRow contentContainerStyle={{ gap: 8 }}>
          {REMINDER_PRESETS.map((preset) => (
            <Pressable key={preset.title} onPress={() => addReminder(preset)} style={{ minHeight: 56, maxWidth: 215, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 14, borderWidth: 1, borderColor: t.line, backgroundColor: t.surface, justifyContent: 'center' }}>
              <Text style={{ color: t.text, fontSize: 11.5, fontFamily: t.fonts.uiSemiBold }}>{preset.title}</Text><Text style={{ color: t.text3, fontSize: 10, marginTop: 3 }}>{preset.time} · {preset.note}</Text>
            </Pressable>
          ))}
        </HorizontalScrollRow>
      </View>

      <View style={{ padding: 15, borderRadius: 18, borderWidth: 1, borderColor: t.line, backgroundColor: t.surface, gap: 11 }}>
        <Text style={{ color: t.text, fontSize: 14, fontFamily: t.fonts.uiBold }}>Create a reminder</Text>
        <TextInput value={title} onChangeText={setTitle} placeholder="Reminder title" placeholderTextColor={t.text3} style={{ minHeight: 46, borderRadius: 12, borderWidth: 1, borderColor: t.line, backgroundColor: t.bgElev, color: t.text, paddingHorizontal: 12, fontFamily: t.fonts.ui }} />
        <View style={{ flexDirection: 'row', gap: 9 }}>
          <TextInput value={time} onChangeText={setTime} placeholder="06:00" placeholderTextColor={t.text3} keyboardType="numbers-and-punctuation" maxLength={5} accessibilityLabel="Reminder time in 24-hour format" style={{ flex: 1, minHeight: 46, borderRadius: 12, borderWidth: 1, borderColor: t.line, backgroundColor: t.bgElev, color: t.text, paddingHorizontal: 12, fontFamily: t.fonts.uiMedium }} />
          <View style={{ flex: 2, flexDirection: 'row', flexWrap: 'wrap', gap: 6, alignContent: 'center' }}>
            {([['DHIKR', 'Dhikr'], ['QURAN', "Qur'an"], ['DUA', "Du'a"], ['NASHEED', 'Nasheed'], ['CUSTOM', 'Custom']] as const).map(([value, label]) => <Pressable key={value} onPress={() => setKind(value)} style={{ minHeight: 32, justifyContent: 'center', paddingHorizontal: 9, borderRadius: 10, borderWidth: 1, borderColor: kind === value ? t.accent : t.line, backgroundColor: kind === value ? t.accentSoft12 : t.bgElev }}><Text style={{ color: kind === value ? t.accent : t.text2, fontSize: 10.5, fontFamily: kind === value ? t.fonts.uiSemiBold : t.fonts.ui }}>{label}</Text></Pressable>)}
          </View>
        </View>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 4 }}>
          {WEEKDAYS.map((label, index) => {
            const active = days.includes(index);
            return <Pressable key={`${label}-${index}`} onPress={() => setDays((previous) => active ? previous.filter((day) => day !== index) : [...previous, index].sort())} accessibilityRole="button" accessibilityState={{ selected: active }} style={{ width: 39, height: 39, borderRadius: 12, borderWidth: 1, alignItems: 'center', justifyContent: 'center', borderColor: active ? t.accent : t.line, backgroundColor: active ? t.accentSoft12 : t.bgElev }}><Text style={{ color: active ? t.accent : t.text3, fontSize: 9.5, fontFamily: t.fonts.uiSemiBold }}>{label}</Text></Pressable>;
          })}
        </View>
        <TextInput value={note} onChangeText={setNote} placeholder="A short note (optional)" placeholderTextColor={t.text3} style={{ minHeight: 44, borderRadius: 12, borderWidth: 1, borderColor: t.line, backgroundColor: t.bgElev, color: t.text, paddingHorizontal: 12, fontFamily: t.fonts.ui }} />
        <Pressable onPress={() => addReminder()} style={{ minHeight: 46, borderRadius: 13, backgroundColor: t.accent, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7 }}><Ionicons name="add" size={17} color={t.onAccent} /><Text style={{ color: t.onAccent, fontFamily: t.fonts.uiBold, fontSize: 12 }}>Add reminder</Text></Pressable>
      </View>

      <View style={{ gap: 7 }}>
        <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' }}><Text style={{ color: t.text, fontSize: 14, fontFamily: t.fonts.uiBold }}>Your reminders</Text><Text style={{ color: t.text3, fontSize: 10.5 }}>{reminders.length} saved on this device</Text></View>
        {!ready ? <ActivityIndicator color={t.accent} style={{ marginVertical: 14 }} /> : reminders.length === 0 ? <Text style={{ color: t.text2, fontSize: 12, paddingVertical: 10 }}>No reminders yet. Choose a quick start or create your own.</Text> : reminders.map((reminder) => (
          <View key={reminder.id} style={{ minHeight: 68, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 12, paddingVertical: 9, borderRadius: 15, borderWidth: 1, borderColor: t.line, backgroundColor: t.surface }}>
            <Ionicons name={reminder.enabled ? 'notifications' : 'notifications-off-outline'} size={18} color={reminder.enabled ? t.accent : t.text3} />
            <View style={{ flex: 1, minWidth: 0 }}><Text style={{ color: t.text, fontSize: 12, fontFamily: t.fonts.uiSemiBold }} numberOfLines={1}>{reminder.title}</Text><Text style={{ color: t.text3, fontSize: 10.5, marginTop: 3 }} numberOfLines={1}>{reminder.time} · {reminder.kind} · {reminder.days.length ? reminder.days.map((day) => WEEKDAYS[day]).join(' ') : 'Every day'}{reminder.enabled ? ` · Next ${nextLabel(reminder)}` : ''}</Text></View>
            <Pressable onPress={() => setReminders((previous) => previous.map((item) => item.id === reminder.id ? { ...item, enabled: !item.enabled } : item))} accessibilityRole="switch" accessibilityState={{ checked: reminder.enabled }} style={{ width: 38, height: 36, alignItems: 'center', justifyContent: 'center' }}><Ionicons name={reminder.enabled ? 'pause-circle-outline' : 'play-circle-outline'} size={22} color={t.accent} /></Pressable>
            <Pressable onPress={() => setReminders((previous) => previous.filter((item) => item.id !== reminder.id))} accessibilityLabel={`Delete ${reminder.title}`} style={{ width: 32, height: 36, alignItems: 'center', justifyContent: 'center' }}><Ionicons name="trash-outline" size={17} color={t.danger} /></Pressable>
          </View>
        ))}
      </View>
    </ScrollView>
  );
}

export function WorshipScreen({ onNavigateTab }: { onNavigateTab?: (route: string) => void }) {
  const t = useTheme();
  const styles = useMemo(() => createStyles(t), [t]);
  const notch = useNotchSafePadding();
  const [segment, setSegment] = useState<Segment>('dhikr');
  const tabs: { id: Segment; label: string }[] = [
    { id: 'dhikr', label: 'Dhikr' },
    { id: 'duas', label: 'Duas' },
    { id: 'qibla', label: 'Qibla & Salah' },
    { id: 'guides', label: 'Guides' },
    { id: 'hijri', label: 'Hijri' },
    { id: 'hisn', label: 'Hisn' },
    { id: 'reminders', label: 'Reminders' },
  ];

  return (
    <SafeAreaView
      style={[ styles.root, { paddingTop: notch.top } ]}
      edges={['left', 'right']}
    >
      {/* Screen 10 Header */}
      <View style={styles.topHeader}>
        <ScreenHeading eyebrow="Worship" title="Daily practice" subtitle="Make space for remembrance, every day." />
      </View>

      <View>
        {/* HorizontalScrollRow, not ScrollView: the pager owns horizontal drags
            on Android, so a plain strip here cannot be scrolled (it swipes the
            page instead). */}
        <HorizontalScrollRow
          contentContainerStyle={styles.tabRow}
        >
          {tabs.map((tab) => {
            const active = tab.id === segment;
            return (
              <Pressable
                key={tab.id}
                style={[
                  styles.tab,
                  {
                    backgroundColor: active ? t.accent : t.surface,
                    borderColor: active ? t.accent : t.lineStrong,
                  },
                ]}
                onPress={() => setSegment(tab.id)}
              >
                <Text
                  style={[
                    styles.tabText,
                    {
                      color: active ? '#ffffff' : t.text2,
                      fontFamily: active ? t.fonts.uiBold : t.fonts.uiMedium,
                    },
                  ]}
                >
                  {tab.label}
                </Text>
              </Pressable>
            );
          })}
        </HorizontalScrollRow>
      </View>

      <View style={{ flex: 1 }}>
        {segment === 'dhikr' && <DhikrSegment onNavigateTab={onNavigateTab} />}
        {segment === 'duas' && <DuasSegment />}
        {segment === 'qibla' && <QiblaSalahSegment />}
        {segment === 'guides' && <GuidesSegment />}
        {segment === 'hijri' && <HijriSegment />}
        {segment === 'hisn' && <HisnSegment />}
        {segment === 'reminders' && <RemindersSegment />}
      </View>
    </SafeAreaView>
  );
}

const createStyles = (t: ReturnType<typeof useTheme>) =>
  StyleSheet.create({
    root: { flex: 1, backgroundColor: 'transparent' },
    topHeader: {
      paddingHorizontal: 16,
      paddingTop: 16,
      paddingBottom: 16,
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
    tabRow: {
      flexDirection: 'row',
      paddingHorizontal: 16,
      gap: 8,
      paddingBottom: 10,
      paddingTop: 2,
    },
    tab: {
      minHeight: 48,
      borderRadius: 999,
      paddingHorizontal: 15,
      borderWidth: 1,
      alignItems: 'center',
      justifyContent: 'center',
    },
    tabText: {
      fontSize: 12,
    },
    segmentContent: { paddingHorizontal: 16, paddingTop: 6 },
    segmentIntro: { color: t.text2, fontSize: 12, marginBottom: 12, lineHeight: 17 },
    routineList: {
      gap: 10,
      marginBottom: 18,
    },
    routineCard: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      padding: 11,
      borderRadius: 16,
      borderWidth: 1,
    },
    routineIconTile: {
      width: 48,
      height: 48,
      borderRadius: 14,
      alignItems: 'center',
      justifyContent: 'center',
    },
    routineTitle: {
      fontSize: 14.5,
      marginBottom: 2,
    },
    routineSub: {
      fontSize: 11.5,
    },
    routinePlayBtn: {
      width: 32,
      height: 32,
      borderRadius: 16,
      alignItems: 'center',
      justifyContent: 'center',
    },
    sectionDividerRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: 10,
    },
    sectionSubTitle: {
      fontSize: 15.5,
      letterSpacing: -0.2,
    },
    dhikrStudioCard: {
      backgroundColor: t.surface,
      borderRadius: 24,
      borderWidth: 1,
      borderColor: t.lineStrong,
      padding: 18,
      alignItems: 'center',
      overflow: 'hidden',
      width: '100%',
    },
    presetRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      justifyContent: 'center',
      gap: 7,
      paddingBottom: 12,
      width: '100%',
    },
    presetChip: {
      height: 31,
      borderRadius: 999,
      paddingHorizontal: 13,
      justifyContent: 'center',
      borderWidth: 1,
      overflow: 'hidden',
    },
    targetSwitchRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      justifyContent: 'center',
      gap: 8,
      marginBottom: 14,
    },
    targetChip: {
      paddingHorizontal: 11,
      paddingVertical: 4,
      borderRadius: 10,
      borderWidth: 1,
      overflow: 'hidden',
    },
    dhikrArabic: {
      color: t.text,
      fontSize: 30,
      textAlign: 'center',
      lineHeight: 48,
      fontFamily: t.fonts.arabic,
    },
    dhikrTranslit: {
      color: t.text,
      fontSize: 14.5,
      fontFamily: t.fonts.uiBold,
      marginTop: 6,
    },
    dhikrMeaning: {
      color: t.text2,
      fontSize: 12,
      marginTop: 2,
      textAlign: 'center',
    },
    counterControlRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 22,
      marginTop: 22,
      marginBottom: 18,
    },
    stepCircleBtn: {
      width: 48,
      height: 48,
      borderRadius: 24,
      borderWidth: 1,
      overflow: 'hidden',
      alignItems: 'center',
      justifyContent: 'center',
    },
    orbOuter: {
      width: 154,
      height: 154,
      borderRadius: 77,
      borderWidth: 3,
      padding: 6,
      overflow: 'hidden',
      shadowOpacity: 0.45,
      shadowRadius: 20,
      elevation: 8,
    },
    orbInner: {
      flex: 1,
      borderRadius: 71,
      overflow: 'hidden',
      alignItems: 'center',
      justifyContent: 'center',
    },
    orbProgressArc: {
      position: 'absolute',
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      borderRadius: 71,
      borderWidth: 2,
      opacity: 0.35,
    },
    dhikrCount: {
      fontSize: 42,
      fontVariant: ['tabular-nums'],
      letterSpacing: -1,
    },
    dhikrTarget: {
      fontSize: 13,
      marginTop: -2,
    },
    resetCircleBtn: {
      width: 40,
      height: 40,
      borderRadius: 20,
      borderWidth: 1,
      alignItems: 'center',
      justifyContent: 'center',
    },
    qiblaCard: {
      borderRadius: 20,
      borderWidth: 1,
      padding: 18,
      alignItems: 'center',
      marginBottom: 18,
    },
    qiblaTitle: {
      fontSize: 16,
      marginBottom: 4,
    },
    qiblaSub: {
      fontSize: 12,
      marginBottom: 16,
    },
    compassDial: {
      width: 224,
      height: 224,
      borderRadius: 112,
      borderWidth: 2,
      alignItems: 'center',
      justifyContent: 'center',
      position: 'relative',
    },
    cardinalN: { position: 'absolute', top: 8, fontSize: 13 },
    cardinalE: { position: 'absolute', right: 11, fontSize: 12 },
    cardinalS: { position: 'absolute', bottom: 8, fontSize: 12 },
    cardinalW: { position: 'absolute', left: 10, fontSize: 12 },
    compassInnerRing: {
      width: 168,
      height: 168,
      borderRadius: 84,
      borderWidth: 1,
      alignItems: 'center',
      justifyContent: 'center',
    },
    needleContainer: {
      width: 140,
      height: 140,
      alignItems: 'center',
      justifyContent: 'center',
    },
    kabahBadge: {
      width: 18,
      height: 18,
      borderRadius: 4,
      backgroundColor: '#111827',
      borderWidth: 1.5,
      justifyContent: 'center',
      marginBottom: 2,
    },
    kabahGoldBand: {
      height: 3,
      backgroundColor: '#facc15',
      width: '100%',
    },
    needleNorth: {
      width: 5,
      height: 42,
      borderTopLeftRadius: 3,
      borderTopRightRadius: 3,
    },
    needlePivot: {
      width: 14,
      height: 14,
      borderRadius: 7,
      borderWidth: 2.5,
      marginVertical: -2,
      zIndex: 2,
    },
    needleSouth: {
      width: 4,
      height: 36,
      borderBottomLeftRadius: 2,
      borderBottomRightRadius: 2,
    },
    headingBtnRow: {
      flexDirection: 'row',
      gap: 8,
      marginTop: 8,
    },
    headingStepBtn: {
      paddingHorizontal: 11,
      paddingVertical: 6,
      borderRadius: 9,
      borderWidth: 1,
    },
    adhanPreviewBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      paddingHorizontal: 11,
      paddingVertical: 6,
      borderRadius: 999,
      borderWidth: 1,
    },
    salahRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      paddingHorizontal: 14,
      paddingVertical: 12,
      borderRadius: 14,
      borderWidth: 1,
      marginBottom: 8,
    },
    salahName: {
      flex: 1,
      fontSize: 14,
    },
    salahArabic: {
      fontSize: 16,
      marginRight: 8,
    },
    salahTime: {
      fontSize: 13,
      fontVariant: ['tabular-nums'],
    },
    hijriHeroCard: {
      padding: 18,
      borderRadius: 18,
      borderWidth: 1,
      marginBottom: 6,
    },
    arabic: {
      color: t.text,
      fontSize: 20,
      lineHeight: 34,
      textAlign: 'right',
      fontFamily: t.fonts.arabic,
    },
    transliteration: { color: t.text3, fontSize: 12, marginTop: 8, fontStyle: 'italic' },
    meaning: { color: t.text2, fontSize: 13, lineHeight: 19, marginTop: 8 },
    source: { color: t.text3, fontSize: 10.5, marginTop: 8 },
    hisnRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      paddingVertical: 10,
      paddingHorizontal: 8,
      borderRadius: 12,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderColor: t.line,
    },
    hisnId: {
      color: t.accent,
      fontSize: 12,
      fontFamily: t.fonts.uiSemiBold,
      width: 26,
      fontVariant: ['tabular-nums'],
    },
    hisnTitle: { flex: 1, color: t.text, fontSize: 13, textTransform: 'capitalize' },
    modalRoot: { flex: 1, backgroundColor: t.bg },
    modalHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      padding: 8,
      gap: 8,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: t.line,
    },
    ghost: { width: 40, height: 40, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
    modalTitle: {
      flex: 1,
      color: t.text,
      fontSize: 16,
      fontFamily: t.fonts.uiBold,
      textTransform: 'capitalize',
    },
    hisnEntry: {
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderColor: t.line,
      paddingVertical: 14,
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
    guideLine: { color: t.text, fontSize: 13, marginTop: 4 },
    guideKey: { color: t.accent, fontFamily: t.fonts.uiSemiBold },
  });
