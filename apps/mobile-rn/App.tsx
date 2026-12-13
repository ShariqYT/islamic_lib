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
import { Alert, Animated, BackHandler, Easing, Linking, Modal, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useReducedMotion } from './src/accessibility/useReducedMotion';
import { importOpenedAudio } from './src/imports';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useFonts } from 'expo-font';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { AppPager, type AppPagerHandle } from './src/components/AppPager';
import { PagerLockProvider } from './src/components/PagerLock';
import { ThemeProvider, useTheme, useThemeActions } from './src/theme/ThemeContext';
import { withAlpha } from './src/theme/tokens';
import { SessionProvider, useSession } from './src/auth/SessionContext';
import { PlayerProvider, usePlayer } from './src/player/PlayerContext';
import { CastPlaybackProvider } from './src/components/CastPlayback';
import { NowPlayingModal } from './src/components/NowPlayingModal';
import { MiniPlayer } from './src/components/MiniPlayer';
import { CommandPalette } from './src/components/CommandPalette';
import { ReportDialog } from './src/components/ReportDialog';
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

/**
 * Ambient material backdrop. Each blob is three stacked alpha-blended layers,
 * so this is the app's main overdraw source (12 full-size layers by default).
 * Memoized so tab/page state changes never recompute it, and trimmed on
 * power-saver where the theme already drops the ambient palette.
 */
const AmbientScene = React.memo(function AmbientScene() {
  const t = useTheme();
  const { powerMode } = useThemeActions();
  if (!t.ambient) return null;
  const blobs = powerMode === 'power-saver' ? [] : t.ambient;
  if (blobs.length === 0) return null;
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {blobs.map((blob, i) => (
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
});

/* ---------------- Bottom 5-Tab Bar (Apple-rounded squircle tiles) ---------------- */

function TabItem({ name, focused, onPress, reduceMotion }: {
  name: RouteName; focused: boolean; onPress: () => void; reduceMotion: boolean;
}) {
  const t = useTheme();
  const progress = useRef(new Animated.Value(focused ? 1 : 0)).current;
  useEffect(() => {
    progress.stopAnimation();
    if (reduceMotion) { progress.setValue(focused ? 1 : 0); return; }
    const animation = Animated.timing(progress, {
      toValue: focused ? 1 : 0, duration: 260,
      easing: Easing.out(Easing.cubic), useNativeDriver: true,
    });
    animation.start();
    return () => animation.stop();
  }, [focused, progress, reduceMotion]);
  return (
    <Pressable onPress={onPress} accessibilityRole="tab" accessibilityState={{ selected: focused }} accessibilityLabel={name}
      style={({ pressed }) => [styles.tabItem, pressed && { opacity: 0.72 }]}>
      <Animated.View style={[styles.tabIconTile, {
        backgroundColor: focused ? t.accentSoft12 : 'transparent',
        borderColor: focused ? t.accentSoft20 : 'transparent',
        transform: [{ scale: progress.interpolate({ inputRange: [0, 1], outputRange: [1, 1.045] }) }],
      }]}>
        <Ionicons name={TAB_ICONS[name]} size={19} color={focused ? t.accent : t.text2} />
      </Animated.View>
      <Text style={[styles.tabLabel, { color: focused ? t.accent : t.text3, fontFamily: focused ? t.fonts.uiSemiBold : t.fonts.uiMedium }]} numberOfLines={1}>{name}</Text>
    </Pressable>
  );
}

function CustomTabBar({ index, onSelect }: { index: number; onSelect: (i: number) => void }) {
  const t = useTheme();
  const { powerMode } = useThemeActions();
  const reducedMotion = useReducedMotion();
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.tabBarRoot, { borderTopColor: t.line, backgroundColor: withAlpha(t.bgElev, 0.97) }]}>
      <MiniPlayer />
      <View accessibilityRole="tablist" style={[styles.tabBar, { paddingBottom: Math.max(insets.bottom, 8) }]}>
        {ROUTES.map((name, i) => <TabItem key={name} name={name} focused={index === i}
          onPress={() => onSelect(i)} reduceMotion={reducedMotion || powerMode === 'power-saver'} />)}
      </View>
    </View>
  );
}

/* ---------------- Shell ---------------- */

function AppShell() {
  const t = useTheme();
  const player = usePlayer();
  const session = useSession();
  const pagerRef = useRef<AppPagerHandle>(null);
  const [index, setIndex] = useState(0);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settingsSub, setSettingsSub] = useState<SettingsSubScreen>('main');
  const [bootSplash, setBootSplash] = useState(true);
  const [showOnboarding, setShowOnboarding] = useState(false);
  const [showTour, setShowTour] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [needsFirstRunFlow, setNeedsFirstRunFlow] = useState(false);

  const playOpenedRef = useRef(player.playTrack);
  playOpenedRef.current = player.playTrack;
  useEffect(() => {
    if (Platform.OS !== 'android') return;
    let active = true;
    let chain = Promise.resolve();
    const open = (uri: string) => {
      if (!/^(content|file):\/\//i.test(uri)) return;
      chain = chain.then(async () => {
        const track = await importOpenedAudio(uri);
        if (!active) return;
        if (track) playOpenedRef.current(track);
        else Alert.alert('Unable to open audio', 'The file could not be copied. Try importing it from the library.');
      }).catch(() => {
        if (active) Alert.alert('Unable to open audio', 'The file could not be copied. Try importing it from the library.');
      });
    };
    const subscription = Linking.addEventListener('url', ({ url }) => open(url));
    void Linking.getInitialURL().then(url => { if (active && url) open(url); }).catch(() => {});
    return () => { active = false; subscription.remove(); };
  }, []);

  useEffect(() => {
    Promise.all([checkOnboardingSeen(), checkTourSeen()]).then(([seenOnboard, seenTour]) => {
      if (!seenOnboard || !seenTour) {
        setNeedsFirstRunFlow(true);
      }
    });
  }, []);

  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      // Native modals own Back while visible. Outside a modal, make Back return
      // to the main destination instead of closing the app from a secondary tab.
      if (settingsOpen || showOnboarding || showTour || reportOpen || paletteOpen) return false;
      if (index !== 0) {
        pagerRef.current?.setPage(0);
        setIndex(0);
        return true;
      }
      return false;
    });
    return () => subscription.remove();
  }, [index, paletteOpen, reportOpen, settingsOpen, showOnboarding, showTour]);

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
      if (route === 'Report') {
        setReportOpen(true);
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
        onOpenReport={() => setReportOpen(true)}
      />,
      <OnlineScreen
        key="Browse"
        onRequestSignIn={() => setShowOnboarding(true)}
        onNavigateTab={(tab: string) => goTo(tab)}
      />,
      <QuranScreen key="Qur'an" />,
      <WorshipScreen key="Practice" />,
      <PlayerScreen
        key="Library"
        onOpenSettings={() => openSettings('main')}
        onSignIn={() => setShowOnboarding(true)}
        onBrowse={() => goTo('Browse')}
      />,
    ],
    [goTo, openSettings],
  );

  return (
    <View style={[styles.root, { backgroundColor: t.bg }]}>
      <AmbientScene />
      <PagerLockProvider>
        <View style={styles.pageFrame}>
          <AppPager
            ref={pagerRef}
            index={index}
            onSelect={setIndex}
            scrollEnabled={!player.expanded}
            tabs={tabs}
          />
        </View>
      </PagerLockProvider>
      <CustomTabBar index={index} onSelect={(i) => goTo(ROUTES[i])} />
      <NowPlayingModal />

      {/* Settings & Customization Modal (Screens 12, 13, 14, 15) */}
      <Modal
        visible={settingsOpen}
        animationType="slide"
        onRequestClose={() => setSettingsOpen(false)}
      >
        {/* A Modal is its own window: nothing outside it can inset it, so this
            needs a real SafeAreaView or "Settings" hides under the status bar. */}
        <SafeAreaView style={{ flex: 1, backgroundColor: t.bg }} edges={['top', 'bottom', 'left', 'right']}>
          <View style={{ flex: 1, width: '100%', maxWidth: 840, alignSelf: 'center' }}>
          <SettingsScreen
            initialSubScreen={settingsSub}
            onClose={() => setSettingsOpen(false)}
            onStartOnboarding={() => {
              setNeedsFirstRunFlow(true);
              setBootSplash(true);
            }}
            onStartTour={() => setShowTour(true)}
            onOpenReport={() => setReportOpen(true)}
            onSignIn={() => {
              // Onboarding carries the inline login form.
              setSettingsOpen(false);
              setShowOnboarding(true);
            }}
            onSignOut={() => {
              // SessionProvider owns the cookie jar and the profile reset.
              setSettingsOpen(false);
              void session.signOut();
            }}
          />
          </View>
        </SafeAreaView>
      </Modal>

      <ReportDialog
        visible={reportOpen}
        onClose={() => setReportOpen(false)}
        page={`/${ROUTES[index]?.toLowerCase() ?? 'home'}`}
      />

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
            <CastPlaybackProvider>
              <PlayerProvider>
                <AppShell />
              </PlayerProvider>
            </CastPlaybackProvider>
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
    width: '100%',
    maxWidth: 840,
    alignSelf: 'center',
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  pageFrame: {
    width: '100%',
    maxWidth: 1080,
    alignSelf: 'center',
    flex: 1,
  },
  tabBar: {
    flexDirection: 'row',
    paddingTop: 6,
    paddingHorizontal: 7,
  },
  tabItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    minHeight: 58,
    paddingHorizontal: 1,
    paddingVertical: 2,
  },
  tabIconTile: {
    width: 54,
    height: 31,
    borderRadius: 16,
    overflow: 'hidden',
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabLabel: {
    maxWidth: '100%',
    fontSize: 10.5,
    letterSpacing: -0.1,
  },
});
