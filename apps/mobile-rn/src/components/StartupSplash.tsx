/**
 * Screen 1 & Screen 2 of the IslamicLib Player UI Showcase:
 * 1. Theme-aware Splash Screen (Crescent + Mihrab-Waveform mark + "IslamicLib Player"
 *    + "Listen · Learn · Practice" + Mosque silhouette + progress indicator).
 * 2. Onboarding Welcome Screen ("Nasheeds, Qur'an & More" + floating 3D-styled cards
 *    with glowing headphones + "Get Started →" + "Already have an account? Log in").
 */
import React, { useEffect, useState } from 'react';
import {
  Animated,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useTheme, useThemeActions } from '../theme/ThemeContext';
import { mix, withAlpha } from '../theme/tokens';

const ONBOARDED_KEY = 'il.onboarded.v1';

export function StartupSplash({ onFinish }: { onFinish?: () => void } = {}) {
  const t = useTheme();
  const { powerMode } = useThemeActions();
  const [visible, setVisible] = useState(true);
  const [fadeAnim] = useState(() => new Animated.Value(1));

  useEffect(() => {
    const holdMs = powerMode === 'power-saver' ? 80 : 620;
    const timer = setTimeout(() => {
      if (powerMode === 'power-saver') {
        setVisible(false);
        onFinish?.();
        return;
      }
      Animated.timing(fadeAnim, {
        toValue: 0,
        duration: 340,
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

export function OnboardingModal({
  visible,
  onDone,
  onLogin,
}: {
  visible: boolean;
  onDone: () => void;
  onLogin: () => void;
}) {
  const t = useTheme();

  if (!visible) return null;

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
            { backgroundColor: withAlpha(t.accent, 0.2) },
          ]}
        />

        <View style={styles.onboardContent}>
          <Text style={[styles.onboardTitle, { color: t.text, fontFamily: t.fonts.uiBold }]}>
            Nasheeds,{'\n'}Qur&apos;an &amp; More
          </Text>
          <Text style={[styles.onboardSub, { color: t.text2, fontFamily: t.fonts.ui }]}>
            A complete Islamic audio{'\n'}experience in one beautiful app.
          </Text>

          {/* 3D Floating Cards + Headphones Showcase */}
          <View style={styles.heroComposition}>
            {/* Floating Mini Cards */}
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
              <Ionicons name="heart" size={18} color={t.accent} />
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
                <Ionicons name="headset" size={56} color={t.accent} />
              </View>
            </LinearGradient>
          </View>

          {/* CTA Buttons */}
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
                  Get Started
                </Text>
                <Ionicons name="arrow-forward" size={18} color="#ffffff" />
              </LinearGradient>
            </Pressable>

            <Pressable onPress={onLogin} hitSlop={10} style={styles.loginLinkWrap}>
              <Text style={[styles.loginLinkText, { color: t.text2, fontFamily: t.fonts.ui }]}>
                Already have an account?{' '}
                <Text style={{ color: t.accent, fontFamily: t.fonts.uiSemiBold }}>Log in</Text>
              </Text>
            </Pressable>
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
    marginTop: -44,
  },
  crescentWrap: {
    marginBottom: 18,
  },
  markBox: {
    width: 82,
    height: 82,
    borderRadius: 24,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 20,
  },
  markArch: {
    width: 48,
    height: 52,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderWidth: 2.5,
    alignItems: 'center',
    justifyContent: 'flex-end',
    paddingBottom: 6,
  },
  markBars: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 5,
  },
  markBar: {
    width: 4.5,
    borderRadius: 3,
  },
  splashTitle: {
    fontSize: 28,
    letterSpacing: -0.4,
    marginBottom: 6,
  },
  splashSub: {
    fontSize: 13,
    letterSpacing: 1.2,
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
    width: 112,
    height: 56,
    borderTopLeftRadius: 60,
    borderTopRightRadius: 60,
    marginBottom: 28,
  },
  domeSmall: {
    position: 'absolute',
    bottom: 28,
    width: 56,
    height: 30,
    borderTopLeftRadius: 30,
    borderTopRightRadius: 30,
  },
  minaret: {
    position: 'absolute',
    bottom: 28,
    width: 12,
    borderTopLeftRadius: 6,
    borderTopRightRadius: 6,
  },
  horizonBase: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 32,
  },
  progressTrack: {
    position: 'absolute',
    bottom: 34,
    width: 120,
    height: 5,
    borderRadius: 99,
    backgroundColor: 'rgba(255,255,255,0.14)',
    overflow: 'hidden',
  },
  progressFill: {
    width: '65%',
    height: '100%',
    borderRadius: 99,
  },
  onboardRoot: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 28,
  },
  onboardGlow: {
    position: 'absolute',
    width: 300,
    height: 300,
    borderRadius: 150,
    top: '28%',
  },
  onboardContent: {
    width: '100%',
    maxWidth: 380,
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 36,
    gap: 22,
  },
  onboardTitle: {
    fontSize: 30,
    lineHeight: 36,
    textAlign: 'center',
    letterSpacing: -0.5,
  },
  onboardSub: {
    fontSize: 14,
    lineHeight: 21,
    textAlign: 'center',
  },
  heroComposition: {
    width: 260,
    height: 240,
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: 10,
  },
  centerHeroTile: {
    width: 136,
    height: 150,
    borderRadius: 28,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    transform: [{ rotate: '-6deg' }],
    shadowOpacity: 0.45,
    shadowRadius: 24,
    elevation: 10,
  },
  headphoneGlowCircle: {
    width: 92,
    height: 92,
    borderRadius: 46,
    alignItems: 'center',
    justifyContent: 'center',
  },
  floatingCard: {
    position: 'absolute',
    width: 68,
    height: 54,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  miniLine: {
    width: 32,
    height: 4,
    borderRadius: 2,
  },
  floatingTopLeft: {
    top: 10,
    left: 8,
    transform: [{ rotate: '-14deg' }],
  },
  floatingTopRight: {
    top: 14,
    right: 6,
    transform: [{ rotate: '12deg' }],
  },
  floatingBottomLeft: {
    bottom: 14,
    left: 10,
    transform: [{ rotate: '10deg' }],
  },
  floatingBottomRight: {
    bottom: 12,
    right: 8,
    transform: [{ rotate: '-10deg' }],
  },
  onboardFooter: {
    width: '100%',
    alignItems: 'center',
    gap: 16,
  },
  getStartedBtn: {
    width: '100%',
    maxWidth: 280,
    borderRadius: 999,
    overflow: 'hidden',
  },
  getStartedGrad: {
    height: 52,
    borderRadius: 999,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  getStartedText: {
    color: '#ffffff',
    fontSize: 15.5,
  },
  loginLinkWrap: {
    paddingVertical: 4,
  },
  loginLinkText: {
    fontSize: 13,
  },
});
