/**
 * IslamicLib Player — Android React Native App Shell matching all 15 screens
 * of the IslamicLib Player UI Showcase + Desktop-Parity Guided Tour:
 *  1. Splash Screen (StartupSplash)
 *  2. Onboarding (OnboardingModal — with top-left ✕ close, full sign-in features & inline login)
 *  3. Guided Tour (GuidedTourModal — desktop-parity step-by-step walkthrough)
 *  4. Home (Discover) — HomeScreen
 *  5. Nasheeds List — PlayerScreen (Library tab)
 *  6. Player (Now Playing) — NowPlayingModal
 *  7. Queue & Lyrics — NowPlayingModal Queue/Lyrics sheet
 *  8. Online Catalog — OnlineScreen (Browse tab)
 *  9. Qur'an (Surahs) — QuranScreen (Qur'an tab)
 * 10. Surah Reading — QuranScreen Reading Modal
 * 11. Daily Practice — WorshipScreen (Practice tab)
 * 12. Dhikr Counter — WorshipScreen Counter Studio
 * 13. Settings — SettingsScreen Modal / sheet
 * 14. Theme Selection — SettingsScreen ('appearance')
 * 15. Surface Material — SettingsScreen ('material')
 * 16. Accent Color — SettingsScreen ('accent')
 */
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Image, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useFonts } from 'expo-font';
import { LinearGradient } from 'expo-linear-gradient';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { AppPager, type AppPagerHandle } from './src/components/AppPager';
import { ThemeProvider, useTheme } from './src/theme/ThemeContext';
import { mix, withAlpha } from './src/theme/tokens';
import { SessionProvider } from './src/auth/SessionContext';
import { PlayerProvider, usePlayer } from './src/player/PlayerContext';
import { NowPlayingModal } from './src/components/NowPlayingModal';
import { MiniPlayer } from './src/components/MiniPlayer';
import { CommandPalette } from './src/components/CommandPalette';
import { RadialGlow } from './src/components/ui';
import {
  checkOnboardingSeen,
  checkTourSeen,
  GuidedTourModal,
  markOnboardingSeen,
  markTourSeen,
  OnboardingModal,
  StartupSplash,
} from './src/components/StartupSplash';
import { HomeScreen } from './src/screens/HomeScreen';
import { PlayerScreen } from './src/screens/PlayerScreen';
import { OnlineScreen } from './src/screens/OnlineScreen';
import { QuranScreen } from './src/screens/QuranScreen';
import { WorshipScreen } from './src/screens/WorshipScreen';
import { SettingsScreen, SettingsSubScreen } from './src/screens/SettingsScreen';

const ROUTES = ['Home', 'Browse', "Qur'an", 'Practice', 'Library'] as const;
type RouteName = (typeof ROUTES)[number];

const TAB_ICONS: Record<RouteName, keyof typeof Ionicons.glyphMap> = {
  Home: 'home',
  Browse: 'compass',
  "Qur'an": 'book',
  Practice: 'moon',
  Library: 'musical-notes',
};

const routeIndex = (name: string): number => {
  if (name === 'Player') return 4;
  if (name === 'Online') return 1;
  if (name === 'Worship') return 3;
  const i = ROUTES.indexOf(name as RouteName);
  return i === -1 ? 0 : i;
};

/* ---------------- Ambient material backdrop ---------------- */

function AmbientScene() {
  const t = useTheme();
  if (!t.ambient) return null;
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {t.ambient.map((blob, i) => (
        <RadialGlow
          key={i}
          color={blob.color}
          size={blob.size}
          style={{
            position: 'absolute',
            left: `${blob.x * 100}%`,
            top: `${blob.y * 100}%`,
            marginLeft: -blob.size / 2,
            marginTop: -blob.size / 2,
          }}
        />
      ))}
    </View>
  );
}

/* ---------------- Window chrome bar ---------------- */

function ChromeBar({
  onOpenPalette,
  onOpenSettings,
  onOpenOnboarding,
  onOpenTour,
}: {
  onOpenPalette: () => void;
  onOpenSettings: () => void;
  onOpenOnboarding: () => void;
  onOpenTour: () => void;
}) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <View
      style={[
        styles.chrome,
        {
          paddingTop: insets.top,
          height: 42 + insets.top,
          backgroundColor:
            t.mode === 'dark' ? 'rgba(13, 10, 26, 0.84)' : 'rgba(255,255,255,0.84)',
          borderBottomColor: t.line,
        },
      ]}
    >
      <Image
        source={require('./assets/brand/icon.png')}
        style={styles.chromeMark}
        accessibilityIgnoresInvertColors
      />
      <Text style={[styles.chromeWordmark, { color: t.text2, fontFamily: t.fonts.uiBold }]}>
        ISLAMICLIB
      </Text>
      <View style={{ flex: 1 }} />
      <Pressable
        onPress={onOpenOnboarding}
        style={({ pressed }) => [
          styles.chromeAction,
          pressed && { backgroundColor: t.accentSoft12 },
        ]}
        accessibilityLabel="Welcome, Onboarding & Sign In"
      >
        <Ionicons name="person-circle-outline" size={17} color={t.text2} />
      </Pressable>
      <Pressable
        onPress={onOpenTour}
        style={({ pressed }) => [
          styles.chromeAction,
          pressed && { backgroundColor: t.accentSoft12 },
        ]}
        accessibilityLabel="Take the Guided Tour"
      >
        <Ionicons name="compass-outline" size={16} color={t.accent} />
      </Pressable>
      <Pressable
        onPress={onOpenPalette}
        style={({ pressed }) => [
          styles.chromeAction,
          pressed && { backgroundColor: t.accentSoft12 },
        ]}
        accessibilityLabel="Open command palette"
      >
        <Ionicons name="search" size={15} color={t.text2} />
      </Pressable>
      <Pressable
        onPress={onOpenSettings}
        style={({ pressed }) => [
          styles.chromeAction,
          pressed && { backgroundColor: t.accentSoft12 },
        ]}
        accessibilityLabel="Open settings & themes"
      >
        <Ionicons name="settings-outline" size={16} color={t.text2} />
      </Pressable>
    </View>
  );
}

/* ---------------- Bottom 5-Tab Bar (Apple-rounded squircle tiles) ---------------- */

function CustomTabBar({ index, onSelect }: { index: number; onSelect: (i: number) => void }) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.tabBarRoot, { borderTopColor: t.line, backgroundColor: t.bgElev }]}>
      <MiniPlayer />
      <View style={[styles.tabBar, { paddingBottom: Math.max(insets.bottom, 8) }]}>
        {ROUTES.map((name, i) => {
          const focused = index === i;
          return (
            <Pressable
              key={name}
              onPress={() => onSelect(i)}
              accessibilityRole="button"
              accessibilityState={focused ? { selected: true } : {}}
              accessibilityLabel={name}
              style={({ pressed }) => [styles.tabItem, pressed && { opacity: 0.72 }]}
            >
              <View
                style={[
                  styles.tabIconTile,
                  {
                    backgroundColor: focused ? t.accent : t.surface2,
                    borderColor: focused ? withAlpha(t.accent, 0.75) : t.line,
                  },
                ]}
              >
                {focused && (
                  <LinearGradient
                    colors={[t.accent, mix(t.accent, '#4f46e5', 0.35)]}
                    start={{ x: 0.2, y: 0 }}
                    end={{ x: 0.8, y: 1 }}
                    style={[StyleSheet.absoluteFill, { borderRadius: 12 }]}
                  />
                )}
                <Ionicons
                  name={TAB_ICONS[name]}
                  size={16}
                  color={focused ? '#ffffff' : t.text2}
                />
              </View>
              <Text
                style={[
                  styles.tabLabel,
                  { color: focused ? t.accent : t.text3 },
                ]}
                numberOfLines={1}
              >
                {name}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

/* ---------------- Shell ---------------- */

function AppShell() {
  const t = useTheme();
  const player = usePlayer();
  const pagerRef = useRef<AppPagerHandle>(null);
  const [index, setIndex] = useState(0);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settingsSub, setSettingsSub] = useState<SettingsSubScreen>('main');
  const [bootSplash, setBootSplash] = useState(true);
  const [showOnboarding, setShowOnboarding] = useState(false);
  const [showTour, setShowTour] = useState(false);
  const [needsFirstRunFlow, setNeedsFirstRunFlow] = useState(false);

  useEffect(() => {
    Promise.all([checkOnboardingSeen(), checkTourSeen()]).then(([seenOnboard, seenTour]) => {
      if (!seenOnboard || !seenTour) {
        setNeedsFirstRunFlow(true);
      }
    });
  }, []);

  const openSettings = useCallback((sub: SettingsSubScreen = 'main') => {
    setSettingsSub(sub);
    setSettingsOpen(true);
  }, []);

  const goTo = useCallback(
    (route: string) => {
      if (route === 'Settings') {
        openSettings('main');
        return;
      }
      if (route === 'Tour') {
        setShowTour(true);
        return;
      }
      if (route === 'Onboarding') {
        setNeedsFirstRunFlow(true);
        setBootSplash(true);
        return;
      }
      const i = routeIndex(route);
      pagerRef.current?.setPage(i);
      setIndex(i);
    },
    [openSettings],
  );

  const tabs = useMemo(
    () => [
      <HomeScreen
        key="Home"
        onNavigate={(tab: string) => goTo(tab)}
        onOpenSettings={() => openSettings('main')}
        onOpenPalette={() => setPaletteOpen(true)}
      />,
      <OnlineScreen
        key="Browse"
        onRequestSignIn={() => setShowOnboarding(true)}
        onNavigateTab={(tab: string) => goTo(tab)}
      />,
      <QuranScreen key="Qur'an" />,
      <WorshipScreen key="Practice" />,
      <PlayerScreen key="Library" />,
    ],
    [goTo, openSettings],
  );

  return (
    <View style={[styles.root, { backgroundColor: t.bg }]}>
      <AmbientScene />
      <ChromeBar
        onOpenPalette={() => setPaletteOpen(true)}
        onOpenSettings={() => openSettings('main')}
        onOpenOnboarding={() => {
          setNeedsFirstRunFlow(true);
          setBootSplash(true);
        }}
        onOpenTour={() => setShowTour(true)}
      />
      <AppPager
        ref={pagerRef}
        index={index}
        onSelect={setIndex}
        scrollEnabled={!player.expanded}
        tabs={tabs}
      />
      <CustomTabBar index={index} onSelect={(i) => goTo(ROUTES[i])} />
      <NowPlayingModal />

      {/* Settings & Customization Modal (Screens 12, 13, 14, 15) */}
      <Modal
        visible={settingsOpen}
        animationType="slide"
        onRequestClose={() => setSettingsOpen(false)}
      >
        <View style={{ flex: 1, backgroundColor: t.bg }}>
          <SettingsScreen
            initialSubScreen={settingsSub}
            onClose={() => setSettingsOpen(false)}
            onStartOnboarding={() => {
              setNeedsFirstRunFlow(true);
              setBootSplash(true);
            }}
            onStartTour={() => setShowTour(true)}
          />
        </View>
      </Modal>

      {/* Step 1: Startup Splash -> transitions to Onboarding for new users */}
      {bootSplash && (
        <StartupSplash
          onFinish={() => {
            setBootSplash(false);
            if (needsFirstRunFlow) {
              setShowOnboarding(true);
            }
          }}
        />
      )}

      {/* Step 2: Rich Onboarding Modal (with Top-Left ✕ close, Sign-In details & inline login) -> transitions to Guided Tour */}
      <OnboardingModal
        visible={showOnboarding}
        onDone={() => {
          markOnboardingSeen();
          setShowOnboarding(false);
          setNeedsFirstRunFlow(false);
          setShowTour(true);
        }}
        onLogin={() => {
          markOnboardingSeen();
          setShowOnboarding(false);
          setNeedsFirstRunFlow(false);
          setShowTour(true);
        }}
      />

      {/* Step 3: Desktop-Parity Guided Tour Modal */}
      <GuidedTourModal
        visible={showTour}
        onClose={() => {
          markTourSeen();
          setShowTour(false);
        }}
        onNavigateTab={(tab: string) => goTo(tab)}
      />

      <CommandPalette
        visible={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        onNavigate={goTo}
      />
      <StatusBar style={t.mode === 'dark' ? 'light' : 'dark'} />
    </View>
  );
}

export default function App() {
  const [fontsLoaded] = useFonts({
    'Inter-Regular': require('./assets/fonts/Inter-Regular.ttf'),
    'Inter-Medium': require('./assets/fonts/Inter-Medium.ttf'),
    'Inter-SemiBold': require('./assets/fonts/Inter-SemiBold.ttf'),
    'Inter-Bold': require('./assets/fonts/Inter-Bold.ttf'),
    'AmiriQuran-Regular': require('./assets/fonts/AmiriQuran-Regular.ttf'),
  });

  if (!fontsLoaded) {
    return <View style={{ flex: 1, backgroundColor: '#0d0a1a' }} />;
  }

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <ThemeProvider>
        <SafeAreaProvider>
          <SessionProvider>
            <PlayerProvider>
              <AppShell />
            </PlayerProvider>
          </SessionProvider>
        </SafeAreaProvider>
      </ThemeProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    overflow: 'hidden',
  },
  chrome: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 6,
  },
  chromeMark: {
    width: 20,
    height: 20,
    borderRadius: 6,
  },
  chromeWordmark: {
    fontSize: 10.5,
    letterSpacing: 1.8,
  },
  chromeAction: {
    width: 32,
    height: 32,
    borderRadius: 11,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabBarRoot: {
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  tabBar: {
    flexDirection: 'row',
    paddingTop: 6,
    paddingHorizontal: 8,
  },
  tabItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingVertical: 2,
  },
  tabIconTile: {
    width: 36,
    height: 36,
    borderRadius: 12,
    overflow: 'hidden',
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabLabel: {
    fontSize: 10,
    fontWeight: '600',
    letterSpacing: 0.2,
  },
});
