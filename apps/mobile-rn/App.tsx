/**
 * IslamicLib Player — app shell, desktop-parity chrome:
 * safe-area 40px window-chrome bar (brand mark + search → command palette),
 * ambient material backdrop, swipeable pager between the five tabs
 * (edge-to-edge horizontal swipe), sidebar-idiom bottom tab bar,
 * slim mini player above it, immersive Now Playing stage.
 * Screens read colors/materials from ThemeProvider.
 */
import React, { useCallback, useMemo, useRef, useState } from 'react';
import { Image, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useFonts } from 'expo-font';
import { LinearGradient } from 'expo-linear-gradient';
import PagerView from 'react-native-pager-view';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { ThemeProvider, useTheme } from './src/theme/ThemeContext';
import { mix, withAlpha } from './src/theme/tokens';
import { SessionProvider } from './src/auth/SessionContext';
import { PlayerProvider } from './src/player/PlayerContext';
import { NowPlayingModal } from './src/components/NowPlayingModal';
import { usePlayer } from './src/player/PlayerContext';
import { MiniPlayer } from './src/components/MiniPlayer';
import { CommandPalette } from './src/components/CommandPalette';
import { RadialGlow } from './src/components/ui';
import { PlayerScreen } from './src/screens/PlayerScreen';
import { OnlineScreen } from './src/screens/OnlineScreen';
import { QuranScreen } from './src/screens/QuranScreen';
import { WorshipScreen } from './src/screens/WorshipScreen';
import { SettingsScreen } from './src/screens/SettingsScreen';

const ROUTES = ['Player', 'Online', "Qur'an", 'Worship', 'Settings'] as const;
type RouteName = (typeof ROUTES)[number];

const TAB_ICONS: Record<RouteName, keyof typeof Ionicons.glyphMap> = {
  Player: 'musical-notes',
  Online: 'compass',
  "Qur'an": 'book',
  Worship: 'heart',
  Settings: 'settings',
};

const routeIndex = (name: string): number => {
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

function ChromeBar({ onOpenPalette }: { onOpenPalette: () => void }) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <View
      style={[
        styles.chrome,
        {
          paddingTop: insets.top,
          height: 40 + insets.top,
          backgroundColor: t.mode === 'dark' ? 'rgba(10, 12, 18, 0.72)' : 'rgba(255,255,255,0.72)',
          borderBottomColor: t.line,
        },
      ]}
    >
      <Image
        source={require('./assets/brand/icon.png')}
        style={styles.chromeMark}
        accessibilityIgnoresInvertColors
      />
      <Text style={[styles.chromeWordmark, { color: t.text3, fontFamily: t.fonts.uiBold }]}>
        ISLAMICLIB PLAYER
      </Text>
      <View style={{ flex: 1 }} />
      <Pressable
        onPress={onOpenPalette}
        style={({ pressed }) => [styles.chromeAction, pressed && { backgroundColor: t.accentSoft12 }]}
        accessibilityLabel="Open command palette"
        accessibilityRole="button"
      >
        <Ionicons name="search" size={15} color={t.text2} />
      </Pressable>
    </View>
  );
}

/* ---------------- Tab bar (sidebar idiom) ---------------- */

function CustomTabBar({ index, onSelect }: { index: number; onSelect: (i: number) => void }) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.tabBarRoot, { borderTopColor: t.line, backgroundColor: t.bgElev }]}>
      <MiniPlayer />
      <View style={[styles.tabBar, { paddingBottom: Math.max(insets.bottom, 6) }]}>
        {ROUTES.map((name, i) => {
          const focused = index === i;
          const onPress = () => onSelect(i);
          return (
            <Pressable
              key={name}
              onPress={onPress}
              accessibilityRole="button"
              accessibilityState={focused ? { selected: true } : {}}
              accessibilityLabel={name}
              style={({ pressed }) => [styles.tabItem, pressed && { opacity: 0.62 }]}
            >
              <View
                style={[
                  styles.tabIconTile,
                  focused && {
                    overflow: 'hidden',
                    borderColor: withAlpha(t.accent, 0.65),
                    shadowColor: t.accent,
                    shadowOpacity: 0.55,
                    shadowRadius: 12,
                    elevation: 6,
                  },
                ]}
              >
                {focused ? (
                  <LinearGradient
                    colors={[t.accent, mix(t.accent, '#000000', 0.38)]}
                    start={{ x: 0.3, y: 0 }}
                    end={{ x: 0.7, y: 1 }}
                    style={StyleSheet.absoluteFill}
                  />
                ) : (
                  <View style={[StyleSheet.absoluteFill, { backgroundColor: t.surface2 }]} />
                )}
                <Ionicons
                  name={TAB_ICONS[name]}
                  size={17}
                  color={focused ? '#0d0d10' : t.text2}
                />
              </View>
              <Text
                style={[
                  styles.tabLabel,
                  { color: focused ? t.accent : t.text3 },
                ]}
                numberOfLines={1}
              >
                {name.toUpperCase()}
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
  const pagerRef = useRef<PagerView>(null);
  const [index, setIndex] = useState(0);
  const [paletteOpen, setPaletteOpen] = useState(false);

  const goTo = useCallback((route: string) => {
    const i = routeIndex(route);
    pagerRef.current?.setPage(i);
    setIndex(i);
  }, []);

  const tabs = useMemo(
    () => [
      <PlayerScreen key="Player" />,
      <OnlineScreen key="Online" onRequestSignIn={() => goTo('Settings')} />,
      <QuranScreen key="Qur'an" />,
      <WorshipScreen key="Worship" />,
      <SettingsScreen key="Settings" />,
    ],
    [goTo],
  );

  return (
    <View style={[styles.root, { backgroundColor: t.bg }]}>
      <AmbientScene />
      <ChromeBar onOpenPalette={() => setPaletteOpen(true)} />
      {/* Swipe between tabs — locked while Now Playing is open so the two
          gesture systems never fight (the stage owns swipes then). */}
      {Platform.OS === 'web' ? (
        <View style={styles.pager}>
          <View style={styles.pagerPage}>{tabs[index]}</View>
        </View>
      ) : (
        <PagerView
          ref={pagerRef}
          style={styles.pager}
          initialPage={0}
          onPageSelected={(e) => setIndex(e.nativeEvent.position)}
          scrollEnabled={!player.expanded}
          offscreenPageLimit={1}
          overdrag
        >
          {tabs.map((tab, i) => (
            <View key={i} collapsable={false} style={styles.pagerPage}>
              {tab}
            </View>
          ))}
        </PagerView>
      )}
      <CustomTabBar index={index} onSelect={(i) => goTo(ROUTES[i])} />
      <NowPlayingModal />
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

  // Keep the native splash up until brand fonts are ready.
  if (!fontsLoaded) {
    return <View style={{ flex: 1, backgroundColor: '#160f14' }} />;
  }

  return (
    <GestureHandlerRootView style={styles.webStage}>
      <View style={styles.phoneViewport}>
        <ThemeProvider>
          <SafeAreaProvider>
            <SessionProvider>
              <PlayerProvider>
                <AppShell />
              </PlayerProvider>
            </SessionProvider>
          </SafeAreaProvider>
        </ThemeProvider>
      </View>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  webStage: {
    flex: 1,
    backgroundColor: '#090b10',
    alignItems: Platform.OS === 'web' ? 'center' : 'stretch',
    justifyContent: Platform.OS === 'web' ? 'center' : 'flex-start',
  },
  phoneViewport: {
    flex: 1,
    width: '100%',
    ...(Platform.OS === 'web'
      ? ({
          maxWidth: 420,
          maxHeight: 900,
          borderRadius: 32,
          overflow: 'hidden',
          borderWidth: 1,
          borderColor: 'rgba(255,255,255,0.12)',
        } as any)
      : {}),
  },
  root: {
    flex: 1,
  },
  pager: {
    flex: 1,
  },
  pagerPage: {
    flex: 1,
  },
  chrome: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 8,
  },
  chromeMark: {
    width: 19,
    height: 19,
    borderRadius: 5,
  },
  chromeWordmark: {
    fontSize: 10,
    letterSpacing: 1.8,
    fontWeight: '700',
  },
  chromeAction: {
    width: 30,
    height: 28,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabBarRoot: {
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  tabBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    paddingTop: 7,
    minHeight: 58,
  },
  tabItem: {
    flex: 1,
    alignItems: 'center',
    gap: 4,
    paddingVertical: 2,
  },
  tabIconTile: {
    width: 36,
    height: 30,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'transparent',
  },
  tabLabel: {
    fontSize: 7.5,
    letterSpacing: 1.3,
    fontFamily: 'Inter-Bold',
  },
});
