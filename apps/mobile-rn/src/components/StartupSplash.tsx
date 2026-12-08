/**
 * First-Run & Welcome Flow (matching IslamicLib Player UI Showcase + Desktop AppTour):
 * 1. StartupSplash (Screen 1): Theme-aware Splash Screen (Crescent + Mihrab-Waveform mark +
 *    "IslamicLib Player" + "Listen · Learn · Practice" + Mosque silhouette + progress bar).
 * 2. OnboardingModal (Screen 2):
 *    - Top-left Cross (✕) button so users who don't want to sign in can dismiss immediately
 *    - 3D floating hero cards + headphones emblem
 *    - Expanded feature showcase (Nasheeds & 5-Band EQ, 114 Surahs & Tafsir, Dhikr & Qibla)
 *    - Complete details of Sign-In & Cloud Sync features + optional inline Sign-In form
 *    - "Get Started →" and "Already have an account? Log in"
 * 3. GuidedTourModal (Desktop-parity spotlight walkthrough):
 *    - Interactive multi-step tour walking through Home, Search, Browse, Qur'an,
 *      Daily Practice, MiniPlayer/EQ, and Settings & Themes.
 */
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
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
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useTheme, useThemeActions } from '../theme/ThemeContext';
import { mix, withAlpha } from '../theme/tokens';
import { useSession } from '../auth/SessionContext';

const ONBOARDED_KEY = 'il.onboarded.v3';
const TOUR_SEEN_KEY = 'il.tourSeen.v3';

export function StartupSplash({ onFinish }: { onFinish?: () => void } = {}) {
  const t = useTheme();
  const { powerMode } = useThemeActions();
  const [visible, setVisible] = useState(true);
  const [fadeAnim] = useState(() => new Animated.Value(1));

  useEffect(() => {
    const holdMs = powerMode === 'power-saver' ? 120 : 750;
    const timer = setTimeout(() => {
      if (powerMode === 'power-saver') {
        setVisible(false);
        onFinish?.();
        return;
      }
      Animated.timing(fadeAnim, {
        toValue: 0,
        duration: 320,
        useNativeDriver: false,
      }).start(() => {
        setVisible(false);
        onFinish?.();
      });
    }, holdMs);
    return () => clearTimeout(timer);
  }, [fadeAnim, powerMode, onFinish]);

  if (!visible) return null;

  return (
    <Animated.View style={[styles.splashRoot, { backgroundColor: t.bg, opacity: fadeAnim }]}>
      <LinearGradient
        colors={[t.bg, mix(t.bgElev, t.accent, 0.22), t.bg]}
        locations={[0, 0.62, 1]}
        style={StyleSheet.absoluteFill}
      />

      {/* Ambient radial glow */}
      <View
        style={[
          styles.splashGlow,
          { backgroundColor: withAlpha(t.accent, 0.22) },
        ]}
      />

      <View style={styles.splashCenter}>
        {/* Glowing Crescent */}
        <View style={styles.crescentWrap}>
          <Ionicons name="moon" size={36} color={mix(t.accent, '#ffffff', 0.55)} />
        </View>

        {/* Mihrab + Audio Bars Emblem */}
        <View
          style={[
            styles.markBox,
            {
              backgroundColor: withAlpha(t.accent, 0.16),
              borderColor: withAlpha(t.accent, 0.45),
            },
          ]}
        >
          <View style={[styles.markArch, { borderColor: t.accent }]}>
            <View style={styles.markBars}>
              <View style={[styles.markBar, { height: 14, backgroundColor: withAlpha(t.accent, 0.75) }]} />
              <View style={[styles.markBar, { height: 24, backgroundColor: t.accent }]} />
              <View style={[styles.markBar, { height: 18, backgroundColor: withAlpha(t.accent, 0.85) }]} />
            </View>
          </View>
        </View>

        <Text style={[styles.splashTitle, { color: t.text, fontFamily: t.fonts.uiBold }]}>
          IslamicLib Player
        </Text>
        <Text style={[styles.splashSub, { color: t.text2, fontFamily: t.fonts.uiMedium }]}>
          Listen  ·  Learn  ·  Practice
        </Text>
      </View>

      {/* Horizon Mosque Silhouette */}
      <View style={styles.mosqueHorizon} pointerEvents="none">
        <View style={[styles.minaret, { left: 48, height: 64, backgroundColor: t.bg }]} />
        <View style={[styles.domeSmall, { left: 82, backgroundColor: t.bg }]} />
        <View style={[styles.domeMain, { backgroundColor: t.bg }]} />
        <View style={[styles.domeSmall, { right: 82, backgroundColor: t.bg }]} />
        <View style={[styles.minaret, { right: 48, height: 64, backgroundColor: t.bg }]} />
        <View style={[styles.horizonBase, { backgroundColor: t.bg }]} />
      </View>

      {/* Bottom Progress Pill */}
      <View style={styles.progressTrack}>
        <LinearGradient
          colors={[t.accent, mix(t.accent, '#ffffff', 0.35)]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          style={styles.progressFill}
        />
      </View>
    </Animated.View>
  );
}

const ONBOARD_FEATURES = [
  {
    icon: 'musical-notes' as const,
    title: 'Pure Vocal Nasheeds & Studio EQ',
    desc: 'Stream & import percussion-free nasheeds with a 5-band Equalizer, Sound Modes (Vocals, Warm, Spacious), Queue Snapshots, and 60fps Audio Visualizers.',
  },
  {
    icon: 'book' as const,
    title: "The Noble Qur'an (114 Surahs)",
    desc: 'Read Uthmani Arabic script alongside English translation and Ibn Kathir Tafsir, with verse-by-verse recitation, bookmarks, and Auto-Next Surah.',
  },
  {
    icon: 'moon' as const,
    title: 'Daily Practice, Dhikr & Qibla',
    desc: 'Follow Morning & Evening Adhkar routines, count Dhikr with − / + controls, align with the Precision Qibla Compass, and check the Hijri Calendar.',
  },
];

const SIGN_IN_BENEFITS = [
  {
    icon: 'cloud-done-outline' as const,
    title: 'Cross-Device Cloud Sync',
    desc: 'Sync your favorite nasheeds, custom playlists, and saved Queue Snapshots seamlessly between Android and Windows Desktop.',
  },
  {
    icon: 'bookmark-outline' as const,
    title: "Qur'an Bookmarks & Progress Backup",
    desc: 'Keep your bookmarked Surahs, last-read ayah, and preferred reciter backed up across all your devices.',
  },
  {
    icon: 'flame-outline' as const,
    title: 'Daily Practice & Dhikr History',
    desc: 'Preserve your cumulative Dhikr counter totals and Morning/Evening Adhkar streaks in your personal account.',
  },
  {
    icon: 'cloud-download-outline' as const,
    title: 'Verified Offline Library & Releases',
    desc: 'Download high-bitrate vocal recordings for airplane-mode listening and receive updates from catalog artists.',
  },
];

export function OnboardingModal({
  visible,
  onDone,
  onLogin,
}: {
  visible: boolean;
  onDone: () => void;
  onLogin?: () => void;
}) {
  const t = useTheme();
  const session = useSession();
  const [showSignInForm, setShowSignInForm] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  if (!visible) return null;

  const handleSignInSubmit = async () => {
    if (!email.trim() || !password) {
      setAuthError('Please enter both your email and password.');
      return;
    }
    setSigningIn(true);
    setAuthError(null);
    try {
      await session.signIn(email.trim(), password);
      onDone();
    } catch (err: any) {
      setAuthError(err?.message || 'Sign in failed. You can also continue without signing in.');
    } finally {
      setSigningIn(false);
    }
  };

  return (
    <Modal visible={visible} animationType="fade" transparent statusBarTranslucent>
      <View style={[styles.onboardRoot, { backgroundColor: t.bg }]}>
        <LinearGradient
          colors={[t.bgElev, t.bg]}
          style={StyleSheet.absoluteFill}
        />
        <View
          style={[
            styles.onboardGlow,
            { backgroundColor: withAlpha(t.accent, 0.18) },
          ]}
        />

        {/* Top Bar with Top-Left Cross (✕) Button to Skip Sign-In */}
        <View style={styles.onboardTopBar}>
          <Pressable
            onPress={onDone}
            hitSlop={12}
            style={({ pressed }) => [
              styles.topLeftCloseBtn,
              {
                backgroundColor: t.surface2,
                borderColor: t.lineStrong,
              },
              pressed && { opacity: 0.78, transform: [{ scale: 0.96 }] },
            ]}
            accessibilityLabel="Close onboarding and continue without signing in"
            accessibilityRole="button"
          >
            <Ionicons name="close" size={20} color={t.text} />
          </Pressable>

          <View
            style={[
              styles.onboardPillBadge,
              {
                backgroundColor: t.accentSoft12,
                borderColor: t.accentSoft20,
              },
            ]}
          >
            <Text style={{ color: t.accent, fontSize: 10.5, fontFamily: t.fonts.uiBold, letterSpacing: 1 }}>
              WELCOME TO ISLAMICLIB
            </Text>
          </View>

          <Pressable
            onPress={onDone}
            hitSlop={10}
            style={styles.skipTextBtn}
          >
            <Text style={{ color: t.text2, fontSize: 12.5, fontFamily: t.fonts.uiSemiBold }}>
              Skip
            </Text>
          </Pressable>
        </View>

        <ScrollView
          style={{ flex: 1, width: '100%' }}
          contentContainerStyle={styles.onboardScrollContent}
          showsVerticalScrollIndicator={false}
        >
          <Text style={[styles.onboardTitle, { color: t.text, fontFamily: t.fonts.uiBold }]}>
            Nasheeds,{'\n'}Qur&apos;an &amp; More
          </Text>
          <Text style={[styles.onboardSub, { color: t.text2, fontFamily: t.fonts.ui }]}>
            A complete Islamic audio &amp; daily worship{'\n'}experience in one Apple-smooth studio app.
          </Text>

          {/* 3D Floating Cards + Headphones Showcase */}
          <View style={styles.heroComposition}>
            <View
              style={[
                styles.floatingCard,
                styles.floatingTopLeft,
                { backgroundColor: t.surface2, borderColor: withAlpha(t.accent, 0.35) },
              ]}
            >
              <Ionicons name="musical-notes" size={18} color={t.accent} />
              <View style={[styles.miniLine, { backgroundColor: withAlpha(t.text, 0.35) }]} />
            </View>

            <View
              style={[
                styles.floatingCard,
                styles.floatingTopRight,
                { backgroundColor: t.surface2, borderColor: withAlpha(t.accent, 0.35) },
              ]}
            >
              <Ionicons name="book" size={18} color={t.accent} />
              <View style={[styles.miniLine, { backgroundColor: withAlpha(t.text, 0.35) }]} />
            </View>

            <View
              style={[
                styles.floatingCard,
                styles.floatingBottomLeft,
                { backgroundColor: t.surface2, borderColor: withAlpha(t.accent, 0.35) },
              ]}
            >
              <Ionicons name="moon" size={18} color={t.accent} />
              <View style={[styles.miniLine, { backgroundColor: withAlpha(t.text, 0.35) }]} />
            </View>

            <View
              style={[
                styles.floatingCard,
                styles.floatingBottomRight,
                { backgroundColor: t.surface2, borderColor: withAlpha(t.accent, 0.35) },
              ]}
            >
              <Ionicons name="compass" size={18} color={t.accent} />
              <View style={[styles.miniLine, { backgroundColor: withAlpha(t.text, 0.35) }]} />
            </View>

            {/* Center Headphones Tile */}
            <LinearGradient
              colors={[t.surface3, t.surface]}
              style={[
                styles.centerHeroTile,
                {
                  borderColor: withAlpha(t.accent, 0.55),
                  shadowColor: t.accent,
                },
              ]}
            >
              <View
                style={[
                  styles.headphoneGlowCircle,
                  { backgroundColor: withAlpha(t.accent, 0.22) },
                ]}
              >
                <Ionicons name="headset" size={50} color={t.accent} />
              </View>
            </LinearGradient>
          </View>

          {/* Section 1: What's Inside IslamicLib */}
          <View style={styles.sectionBlock}>
            <Text style={[styles.sectionEyebrow, { color: t.accent, fontFamily: t.fonts.uiBold }]}>
              EVERYTHING INCLUDED · NO ACCOUNT REQUIRED
            </Text>
            {ONBOARD_FEATURES.map((feat, i) => (
              <View
                key={i}
                style={[
                  styles.featureCard,
                  { backgroundColor: t.surface, borderColor: t.lineStrong },
                ]}
              >
                <View style={[styles.featureIconBox, { backgroundColor: t.accentSoft12 }]}>
                  <Ionicons name={feat.icon} size={18} color={t.accent} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.featureTitle, { color: t.text, fontFamily: t.fonts.uiBold }]}>
                    {feat.title}
                  </Text>
                  <Text style={[styles.featureDesc, { color: t.text2, fontFamily: t.fonts.ui }]}>
                    {feat.desc}
                  </Text>
                </View>
              </View>
            ))}
          </View>

          {/* Section 2: All Sign-In & Cloud Sync Features */}
          <View
            style={[
              styles.signInFeaturesBox,
              {
                backgroundColor: t.surface,
                borderColor: withAlpha(t.accent, 0.4),
              },
            ]}
          >
            <View style={styles.signInHeaderRow}>
              <View style={[styles.featureIconBox, { backgroundColor: t.accentSoft12 }]}>
                <Ionicons name="person-circle-outline" size={20} color={t.accent} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.featureTitle, { color: t.text, fontFamily: t.fonts.uiBold }]}>
                  Sign-In &amp; Cloud Sync Features
                </Text>
                <Text style={{ color: t.text2, fontSize: 11.5, fontFamily: t.fonts.ui, marginTop: 1 }}>
                  Optional — sign in anytime or tap ✕ in the top-left to use offline
                </Text>
              </View>
            </View>

            <View style={{ gap: 10, marginTop: 12 }}>
              {SIGN_IN_BENEFITS.map((item, idx) => (
                <View key={idx} style={styles.benefitRow}>
                  <View style={[styles.benefitCheck, { backgroundColor: t.accentSoft12 }]}>
                    <Ionicons name={item.icon} size={15} color={t.accent} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: t.text, fontSize: 12.5, fontFamily: t.fonts.uiBold }}>
                      {item.title}
                    </Text>
                    <Text style={{ color: t.text2, fontSize: 11.5, fontFamily: t.fonts.ui, lineHeight: 16, marginTop: 1 }}>
                      {item.desc}
                    </Text>
                  </View>
                </View>
              ))}
            </View>

            {/* Inline Sign-In Form when user taps "Log in" */}
            {showSignInForm && (
              <View style={[styles.inlineLoginBox, { borderTopColor: t.line }]}>
                <Text style={{ color: t.text, fontSize: 13, fontFamily: t.fonts.uiBold, marginBottom: 8 }}>
                  Sign In to IslamicLib Account
                </Text>
                <TextInput
                  value={email}
                  onChangeText={setEmail}
                  placeholder="Email address"
                  placeholderTextColor={t.text3}
                  autoCapitalize="none"
                  keyboardType="email-address"
                  style={[
                    styles.loginInput,
                    { backgroundColor: t.surface2, borderColor: t.lineStrong, color: t.text },
                  ]}
                />
                <TextInput
                  value={password}
                  onChangeText={setPassword}
                  placeholder="Password"
                  placeholderTextColor={t.text3}
                  secureTextEntry
                  style={[
                    styles.loginInput,
                    { backgroundColor: t.surface2, borderColor: t.lineStrong, color: t.text },
                  ]}
                />
                {authError && (
                  <Text style={{ color: t.danger, fontSize: 11.5, fontFamily: t.fonts.uiMedium }}>
                    {authError}
                  </Text>
                )}
                <View style={{ flexDirection: 'row', gap: 8, marginTop: 4 }}>
                  <Pressable
                    onPress={handleSignInSubmit}
                    disabled={signingIn}
                    style={[styles.inlineSubmitBtn, { backgroundColor: t.accent, flex: 1 }]}
                  >
                    {signingIn ? (
                      <ActivityIndicator size="small" color="#fff" />
                    ) : (
                      <Text style={{ color: '#fff', fontSize: 13, fontFamily: t.fonts.uiBold }}>
                        Sign In &amp; Sync
                      </Text>
                    )}
                  </Pressable>
                  <Pressable
                    onPress={() => setShowSignInForm(false)}
                    style={[
                      styles.inlineCancelBtn,
                      { backgroundColor: t.surface2, borderColor: t.lineStrong },
                    ]}
                  >
                    <Text style={{ color: t.text2, fontSize: 12.5, fontFamily: t.fonts.uiMedium }}>
                      Cancel
                    </Text>
                  </Pressable>
                </View>
              </View>
            )}
          </View>

          {/* Bottom CTA Buttons */}
          <View style={styles.onboardFooter}>
            <Pressable
              onPress={onDone}
              style={({ pressed }) => [
                styles.getStartedBtn,
                pressed && { opacity: 0.9, transform: [{ scale: 0.98 }] },
              ]}
            >
              <LinearGradient
                colors={[t.accent, mix(t.accent, '#4f46e5', 0.38)]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.getStartedGrad}
              >
                <Text style={[styles.getStartedText, { fontFamily: t.fonts.uiBold }]}>
                  Get Started &amp; Take Guided Tour
                </Text>
                <Ionicons name="arrow-forward" size={18} color="#ffffff" />
              </LinearGradient>
            </Pressable>

            <Pressable
              onPress={() => {
                setShowSignInForm((v) => !v);
                if (onLogin && showSignInForm) onLogin();
              }}
              hitSlop={10}
              style={styles.loginLinkWrap}
            >
              <Text style={[styles.loginLinkText, { color: t.text2, fontFamily: t.fonts.ui }]}>
                Already have an account?{' '}
                <Text style={{ color: t.accent, fontFamily: t.fonts.uiBold }}>
                  {showSignInForm ? 'Hide sign-in form' : 'Log in'}
                </Text>
              </Text>
            </Pressable>
          </View>
        </ScrollView>
      </View>
    </Modal>
  );
}

/* ============================================================================
 * STEP 3: DESKTOP-PARITY GUIDED TOUR MODAL (matches apps/desktop AppTour.tsx)
 * ============================================================================ */

export interface GuidedTourStep {
  id: string;
  route: string;
  icon: keyof typeof Ionicons.glyphMap;
  targetHint: string;
  title: string;
  body: string;
  position: 'top' | 'middle' | 'bottom';
}

export const GUIDED_TOUR_STEPS: GuidedTourStep[] = [
  {
    id: 'home',
    route: 'Home',
    icon: 'home-outline',
    targetHint: 'Home · Quick-Access Bento Grid',
    title: 'Everything in its place',
    body: "Jump straight into Your Nasheeds, all 114 Surahs of the Qur'an, Daily Practice routines, or the Online Catalog from the Home dashboard — plus Trending Now below.",
    position: 'middle',
  },
  {
    id: 'search',
    route: 'Home',
    icon: 'search-outline',
    targetHint: 'Top Bar & Instant Search',
    title: 'Search (almost) anything',
    body: 'Use the instant search bar on any tab — or tap the magnifying glass in the top bar to open the global Command Palette for recordings, Surahs, themes, and actions.',
    position: 'top',
  },
  {
    id: 'browse',
    route: 'Browse',
    icon: 'compass-outline',
    targetHint: 'Browse Tab · Online Catalog',
    title: 'Explore the Online Catalog',
    body: 'Filter pure-vocal nasheeds by All, Artists, Albums, or Playlists. Tap the download icon on any recording to cache it for offline airplane-mode listening.',
    position: 'middle',
  },
  {
    id: 'quran',
    route: "Qur'an",
    icon: 'book-outline',
    targetHint: "Qur'an Tab · 114 Surahs & Tafsir",
    title: "The Noble Qur'an & Tafsir",
    body: 'Browse all 114 Surahs by Meccan, Medinan, or Bookmarked. Tap any Surah for Uthmani Arabic script, English translation, Ibn Kathir Tafsir, and Auto-Next Surah recitation.',
    position: 'middle',
  },
  {
    id: 'practice',
    route: 'Practice',
    icon: 'moon-outline',
    targetHint: 'Practice Tab · Dhikr, Qibla & Hijri',
    title: 'Daily Practice, Dhikr & Qibla',
    body: 'Follow Morning & Evening Adhkar, count Dhikr with − and + buttons, align with the Precision Qibla Compass, check Prayer Times, and browse the Hijri Calendar.',
    position: 'middle',
  },
  {
    id: 'player',
    route: 'Library',
    icon: 'options-outline',
    targetHint: 'MiniPlayer · Seek Bar, EQ & Queue',
    title: 'Transport, Seek Bar & 5-Band EQ',
    body: 'Scrub audio directly on the MiniPlayer seek bar, or tap it to open Now Playing with the 5-Band Equalizer, Sound Modes, Queue Snapshots, Lyrics, and 1% Volume Hearing Safety.',
    position: 'bottom',
  },
  {
    id: 'settings',
    route: 'Home',
    icon: 'color-palette-outline',
    targetHint: 'Top-Right Gear · Themes & Updates',
    title: '16 Themes, Materials & Updates',
    body: 'Tap the gear icon in the top bar anytime to customize 16 atmospheres, Surface Materials (Default, Glass, Elevated, Outline), 8 Accent Swatches, or replay this tour.',
    position: 'top',
  },
];

export function GuidedTourModal({
  visible,
  onClose,
  onNavigateTab,
}: {
  visible: boolean;
  onClose: () => void;
  onNavigateTab?: (route: string) => void;
}) {
  const t = useTheme();
  const [stepIndex, setStepIndex] = useState(0);

  useEffect(() => {
    if (visible) {
      setStepIndex(0);
      onNavigateTab?.(GUIDED_TOUR_STEPS[0].route);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  if (!visible) return null;

  const step = GUIDED_TOUR_STEPS[stepIndex] ?? GUIDED_TOUR_STEPS[0];
  const isFirst = stepIndex === 0;
  const isLast = stepIndex === GUIDED_TOUR_STEPS.length - 1;

  const goStep = (nextIdx: number) => {
    const clamped = Math.max(0, Math.min(GUIDED_TOUR_STEPS.length - 1, nextIdx));
    setStepIndex(clamped);
    const targetRoute = GUIDED_TOUR_STEPS[clamped]?.route;
    if (targetRoute && onNavigateTab) {
      onNavigateTab(targetRoute);
    }
  };

  return (
    <Modal visible={visible} animationType="fade" transparent statusBarTranslucent>
      <View style={styles.tourBackdrop}>
        {/* Spotlight Target Pill Indicator */}
        <View
          style={[
            styles.tourTargetPill,
            {
              backgroundColor: t.surface2,
              borderColor: t.accent,
            },
          ]}
        >
          <Ionicons name={step.icon} size={15} color={t.accent} />
          <Text style={{ color: t.text, fontSize: 12, fontFamily: t.fonts.uiBold }}>
            {step.targetHint}
          </Text>
        </View>

        {/* Desktop-Parity Tour Card */}
        <View
          style={[
            styles.tourCard,
            {
              backgroundColor: t.surface,
              borderColor: withAlpha(t.accent, 0.55),
              shadowColor: t.accent,
            },
          ]}
        >
          {/* Card Header: GUIDED TOUR badge + step count + close button */}
          <View style={styles.tourCardHead}>
            <View
              style={[
                styles.tourBadge,
                { backgroundColor: t.accentSoft12, borderColor: t.accentSoft20 },
              ]}
            >
              <Ionicons name="compass-outline" size={13} color={t.accent} />
              <Text style={{ color: t.accent, fontSize: 10.5, fontFamily: t.fonts.uiBold, letterSpacing: 0.8 }}>
                GUIDED TOUR
              </Text>
            </View>

            <Text style={{ color: t.text3, fontSize: 11.5, fontFamily: t.fonts.uiBold, marginLeft: 'auto', marginRight: 8 }}>
              {stepIndex + 1} / {GUIDED_TOUR_STEPS.length}
            </Text>

            <Pressable
              onPress={onClose}
              hitSlop={10}
              style={[styles.tourCloseBtn, { backgroundColor: t.surface2 }]}
              accessibilityLabel="End the tour"
            >
              <Ionicons name="close" size={16} color={t.text2} />
            </Pressable>
          </View>

          <Text style={[styles.tourTitle, { color: t.text, fontFamily: t.fonts.uiBold }]}>
            {step.title}
          </Text>
          <Text style={[styles.tourBody, { color: t.text2, fontFamily: t.fonts.ui }]}>
            {step.body}
          </Text>

          {/* Footer: Skip tour | Progress Dots | Back & Next/Done */}
          <View style={styles.tourFoot}>
            <Pressable onPress={onClose} hitSlop={8}>
              <Text style={{ color: t.text3, fontSize: 12, fontFamily: t.fonts.uiSemiBold }}>
                Skip tour
              </Text>
            </Pressable>

            <View style={styles.tourDots}>
              {GUIDED_TOUR_STEPS.map((s, i) => {
                const active = i === stepIndex;
                return (
                  <Pressable
                    key={s.id}
                    onPress={() => goStep(i)}
                    hitSlop={4}
                    style={[
                      styles.tourDot,
                      {
                        width: active ? 18 : 6,
                        backgroundColor: active ? t.accent : withAlpha(t.text, 0.22),
                      },
                    ]}
                  />
                );
              })}
            </View>

            <View style={styles.tourNavBtns}>
              {!isFirst && (
                <Pressable
                  onPress={() => goStep(stepIndex - 1)}
                  style={[
                    styles.tourGhostBtn,
                    { backgroundColor: t.surface2, borderColor: t.lineStrong },
                  ]}
                >
                  <Ionicons name="chevron-back" size={14} color={t.text} />
                  <Text style={{ color: t.text, fontSize: 12, fontFamily: t.fonts.uiSemiBold }}>
                    Back
                  </Text>
                </Pressable>
              )}

              <Pressable
                onPress={() => {
                  if (isLast) {
                    onClose();
                  } else {
                    goStep(stepIndex + 1);
                  }
                }}
                style={[styles.tourPrimaryBtn, { backgroundColor: t.accent }]}
              >
                <Text style={{ color: '#ffffff', fontSize: 12, fontFamily: t.fonts.uiBold }}>
                  {isLast ? 'Done' : 'Next'}
                </Text>
                {!isLast && <Ionicons name="chevron-forward" size={14} color="#ffffff" />}
              </Pressable>
            </View>
          </View>
        </View>
      </View>
    </Modal>
  );
}

export async function checkOnboardingSeen(): Promise<boolean> {
  try {
    const val = await AsyncStorage.getItem(ONBOARDED_KEY);
    return val === '1';
  } catch {
    return true;
  }
}

export async function markOnboardingSeen(): Promise<void> {
  try {
    await AsyncStorage.setItem(ONBOARDED_KEY, '1');
  } catch {}
}

export async function checkTourSeen(): Promise<boolean> {
  try {
    const val = await AsyncStorage.getItem(TOUR_SEEN_KEY);
    return val === '1';
  } catch {
    return true;
  }
}

export async function markTourSeen(): Promise<void> {
  try {
    await AsyncStorage.setItem(TOUR_SEEN_KEY, '1');
  } catch {}
}

const styles = StyleSheet.create({
  splashRoot: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 999,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  splashGlow: {
    position: 'absolute',
    width: 320,
    height: 320,
    borderRadius: 160,
    top: '22%',
  },
  splashCenter: {
    alignItems: 'center',
    zIndex: 2,
    marginBottom: 40,
  },
  crescentWrap: {
    marginBottom: 14,
  },
  markBox: {
    width: 92,
    height: 92,
    borderRadius: 26,
    borderWidth: 1.5,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 20,
  },
  markArch: {
    width: 54,
    height: 62,
    borderTopLeftRadius: 27,
    borderTopRightRadius: 27,
    borderBottomLeftRadius: 10,
    borderBottomRightRadius: 10,
    borderWidth: 2.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  markBars: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 6,
  },
  markBar: {
    width: 4.5,
    borderRadius: 3,
  },
  splashTitle: {
    fontSize: 28,
    letterSpacing: -0.6,
  },
  splashSub: {
    fontSize: 13.5,
    marginTop: 6,
    letterSpacing: 0.6,
  },
  mosqueHorizon: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 120,
    alignItems: 'center',
    justifyContent: 'flex-end',
  },
  domeMain: {
    width: 120,
    height: 60,
    borderTopLeftRadius: 60,
    borderTopRightRadius: 60,
    marginBottom: 26,
    opacity: 0.72,
  },
  domeSmall: {
    position: 'absolute',
    bottom: 26,
    width: 68,
    height: 36,
    borderTopLeftRadius: 34,
    borderTopRightRadius: 34,
    opacity: 0.65,
  },
  minaret: {
    position: 'absolute',
    bottom: 26,
    width: 12,
    borderTopLeftRadius: 6,
    borderTopRightRadius: 6,
    opacity: 0.75,
  },
  horizonBase: {
    width: '100%',
    height: 28,
  },
  progressTrack: {
    position: 'absolute',
    bottom: 44,
    width: 110,
    height: 5,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.14)',
    overflow: 'hidden',
  },
  progressFill: {
    width: '68%',
    height: '100%',
    borderRadius: 999,
  },

  /* Onboarding Modal */
  onboardRoot: {
    flex: 1,
    overflow: 'hidden',
  },
  onboardGlow: {
    position: 'absolute',
    width: 340,
    height: 340,
    borderRadius: 170,
    top: '8%',
    alignSelf: 'center',
  },
  onboardTopBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingTop: 18,
    paddingBottom: 8,
    zIndex: 10,
  },
  topLeftCloseBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: 1,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  onboardPillBadge: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
    overflow: 'hidden',
  },
  skipTextBtn: {
    paddingHorizontal: 8,
    paddingVertical: 6,
    borderRadius: 10,
  },
  onboardScrollContent: {
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 36,
    alignItems: 'center',
  },
  onboardTitle: {
    fontSize: 28,
    lineHeight: 34,
    textAlign: 'center',
    letterSpacing: -0.7,
  },
  onboardSub: {
    fontSize: 13.5,
    lineHeight: 20,
    textAlign: 'center',
    marginTop: 8,
  },
  heroComposition: {
    width: 240,
    height: 175,
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: 14,
  },
  centerHeroTile: {
    width: 112,
    height: 112,
    borderRadius: 30,
    borderWidth: 1.5,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    shadowOpacity: 0.45,
    shadowRadius: 24,
    elevation: 10,
  },
  headphoneGlowCircle: {
    width: 78,
    height: 78,
    borderRadius: 39,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  floatingCard: {
    position: 'absolute',
    width: 58,
    height: 44,
    borderRadius: 14,
    borderWidth: 1,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
  },
  floatingTopLeft: {
    top: 8,
    left: 10,
    transform: [{ rotate: '-10deg' }],
  },
  floatingTopRight: {
    top: 10,
    right: 10,
    transform: [{ rotate: '10deg' }],
  },
  floatingBottomLeft: {
    bottom: 8,
    left: 14,
    transform: [{ rotate: '8deg' }],
  },
  floatingBottomRight: {
    bottom: 8,
    right: 14,
    transform: [{ rotate: '-8deg' }],
  },
  miniLine: {
    width: 24,
    height: 3.5,
    borderRadius: 2,
  },
  sectionBlock: {
    width: '100%',
    gap: 8,
    marginTop: 4,
  },
  sectionEyebrow: {
    fontSize: 10.5,
    letterSpacing: 1.1,
    marginBottom: 2,
  },
  featureCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    padding: 13,
    borderRadius: 18,
    borderWidth: 1,
    overflow: 'hidden',
  },
  featureIconBox: {
    width: 36,
    height: 36,
    borderRadius: 12,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  featureTitle: {
    fontSize: 13.5,
  },
  featureDesc: {
    fontSize: 11.5,
    lineHeight: 16.5,
    marginTop: 2,
  },
  signInFeaturesBox: {
    width: '100%',
    padding: 15,
    borderRadius: 20,
    borderWidth: 1.5,
    overflow: 'hidden',
    marginTop: 14,
  },
  signInHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
  },
  benefitRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  benefitCheck: {
    width: 28,
    height: 28,
    borderRadius: 9,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  inlineLoginBox: {
    marginTop: 14,
    paddingTop: 14,
    borderTopWidth: 1,
    gap: 8,
  },
  loginInput: {
    height: 40,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 12,
    fontSize: 13,
  },
  inlineSubmitBtn: {
    height: 40,
    borderRadius: 12,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  inlineCancelBtn: {
    height: 40,
    paddingHorizontal: 14,
    borderRadius: 12,
    borderWidth: 1,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  onboardFooter: {
    width: '100%',
    alignItems: 'center',
    gap: 12,
    marginTop: 18,
  },
  getStartedBtn: {
    width: '100%',
    height: 50,
    borderRadius: 16,
    overflow: 'hidden',
  },
  getStartedGrad: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  getStartedText: {
    color: '#ffffff',
    fontSize: 15,
  },
  loginLinkWrap: {
    paddingVertical: 4,
  },
  loginLinkText: {
    fontSize: 13,
  },

  /* Guided Tour Modal */
  tourBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(6, 4, 14, 0.68)',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 58,
    paddingBottom: 96,
  },
  tourTargetPill: {
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1.5,
    overflow: 'hidden',
  },
  tourCard: {
    width: '100%',
    borderRadius: 22,
    borderWidth: 1.5,
    padding: 18,
    overflow: 'hidden',
    shadowOpacity: 0.4,
    shadowRadius: 24,
    elevation: 12,
  },
  tourCardHead: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 10,
  },
  tourBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
    overflow: 'hidden',
  },
  tourCloseBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  tourTitle: {
    fontSize: 18,
    letterSpacing: -0.3,
    marginBottom: 6,
  },
  tourBody: {
    fontSize: 13,
    lineHeight: 19,
    marginBottom: 16,
  },
  tourFoot: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  tourDots: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  tourDot: {
    height: 6,
    borderRadius: 3,
  },
  tourNavBtns: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  tourGhostBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 11,
    height: 34,
    borderRadius: 11,
    borderWidth: 1,
    overflow: 'hidden',
  },
  tourPrimaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 14,
    height: 34,
    borderRadius: 11,
    overflow: 'hidden',
  },
});
