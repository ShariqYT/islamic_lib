/**
 * IslamicLib Player — Android React Native App Shell matching all 15 screens
 * of the IslamicLib Player UI Showcase:
 *  1. Splash Screen (StartupSplash)
 *  2. Onboarding (OnboardingModal)
 *  3. Home (Discover) — HomeScreen
 *  4. Nasheeds List — PlayerScreen (Library tab)
 *  5. Player (Now Playing) — NowPlayingModal
 *  6. Queue & Lyrics — NowPlayingModal Queue/Lyrics sheet
 *  7. Online Catalog — OnlineScreen (Browse tab)
 *  8. Qur'an (Surahs) — QuranScreen (Qur'an tab)
 *  9. Surah Reading — QuranScreen Reading Modal
 * 10. Daily Practice — WorshipScreen (Practice tab)
 * 11. Dhikr Counter — WorshipScreen Counter Studio
 * 12. Settings — SettingsScreen Modal / sheet
 * 13. Theme Selection — SettingsScreen ('appearance')
 * 14. Surface Material — SettingsScreen ('material')
 * 15. Accent Color — SettingsScreen ('accent')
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
  markOnboardingSeen,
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
  Practice: 'sparkles',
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
}: {
  onOpenPalette: () => void;
  onOpenSettings: () => void;
  onOpenOnboarding: () => void;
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
        accessibilityLabel="Preview Splash & Onboarding"
      >
        <Ionicons name="sparkles-outline" size={15} color={t.accent} />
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

/* ---------------- Bottom 5-Tab Bar (Showcase Screens 3, 4, 7, 8, 10) ---------------- */

function CustomTabBar({ index, onSelect }: { index: number; onSelect: (i: number) => void }) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.tabBarRoot, { borderTopColor: t.line, backgroundColor: t.bgElev }]}>
      <MiniPlayer />
      <View style={[styles.tabBar, { paddingBottom: Math.max(insets.bottom, 6) }]}>
        {ROUTES.map((name, i) => {
          const focused = index === i;
          return (
            <Pressable
              key={name}
              onPress={() => onSelect(i)}
              accessibilityRole="button"
              accessibilityState={focused ? { selected: true } : {}}
              accessibilityLabel={name}
              style={({ pressed }) => [styles.tabItem, pressed && { opacity: 0.68 }]}
            >
              <View
                style={[
                  styles.tabIconTile,
                  focused && {
                    overflow: 'hidden',
                    borderColor: withAlpha(t.accent, 0.65),
                  },
                ]}
              >
                {focused ? (
                  <LinearGradient
                    colors={[t.accent, mix(t.accent, '#4f46e5', 0.35)]}
                    start={{ x: 0.2, y: 0 }}
                    end={{ x: 0.8, y: 1 }}
                    style={StyleSheet.absoluteFill}
                  />
                ) : (
                  <View style={[StyleSheet.absoluteFill, { backgroundColor: t.surface2 }]} />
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
  const [showSplash, setShowSplash] = useState(false);
  const [showOnboarding, setShowOnboarding] = useState(false);

  useEffect(() => {
    checkOnboardingSeen().then((seen: boolean) => {
      if (!seen) {
        // Accessible anytime via the top sparkles icon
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
        onRequestSignIn={() => openSettings('main')}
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
        onOpenOnboarding={() => setShowSplash(true)}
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
          />
        </View>
      </Modal>

      {/* Screen 1: Startup Splash on initial launch */}
      {bootSplash && (
        <StartupSplash onFinish={() => setBootSplash(false)} />
      )}

      {/* Screen 1 -> Screen 2: Startup Splash + Onboarding preview */}
      {showSplash && (
        <StartupSplash
          onFinish={() => {
            setShowSplash(false);
            setShowOnboarding(true);
          }}
        />
      )}

      {/* Screen 2: Onboarding Modal */}
      <OnboardingModal
        visible={showOnboarding}
        onDone={() => {
          markOnboardingSeen();
          setShowOnboarding(false);
        }}
        onLogin={() => {
          markOnboardingSeen();
          setShowOnboarding(false);
          openSettings('main');
        }}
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
  },
  chrome: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 8,
  },
  chromeMark: {
    width: 18,
    height: 18,
    borderRadius: 5,
  },
  chromeWordmark: {
    fontSize: 10.5,
    letterSpacing: 1.8,
  },
  chromeAction: {
    width: 30,
    height: 30,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabBarRoot: {
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  tabBar: {
    flexDirection: 'row',
    paddingTop: 6,
    paddingHorizontal: 6,
  },
  tabItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
    paddingVertical: 2,
  },
  tabIconTile: {
    width: 32,
    height: 32,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabLabel: {
    fontSize: 10,
    fontWeight: '600',
    letterSpacing: 0.2,
  },
});
