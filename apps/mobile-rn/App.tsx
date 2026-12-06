/**
 * IslamicLib Player — app shell, desktop-parity chrome:
 * 40px window-chrome bar (brand mark + search → command palette),
 * ambient material backdrop, 5-tab flush bottom bar re-skinned to the
 * desktop sidebar idiom, slim mini player above it, immersive Now
 * Playing stage. Screens read colors/materials from ThemeProvider.
 */
import React, { useCallback, useMemo, useRef, useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  NavigationContainer,
  DarkTheme,
  DefaultTheme,
  useNavigation,
} from '@react-navigation/native';
import {
  createBottomTabNavigator,
  type BottomTabBarProps,
} from '@react-navigation/bottom-tabs';
import { Ionicons } from '@expo/vector-icons';
import { useFonts } from 'expo-font';
import { LinearGradient } from 'expo-linear-gradient';
import { ThemeProvider, useTheme } from './src/theme/ThemeContext';
import { mix } from './src/theme/tokens';
import { SessionProvider } from './src/auth/SessionContext';
import { PlayerProvider } from './src/player/PlayerContext';
import { NowPlayingModal } from './src/components/NowPlayingModal';
import { MiniPlayer } from './src/components/MiniPlayer';
import { CommandPalette } from './src/components/CommandPalette';
import { RadialGlow } from './src/components/ui';
import { PlayerScreen } from './src/screens/PlayerScreen';
import { OnlineScreen } from './src/screens/OnlineScreen';
import { QuranScreen } from './src/screens/QuranScreen';
import { WorshipScreen } from './src/screens/WorshipScreen';
import { AccountScreen } from './src/screens/AccountScreen';

const Tab = createBottomTabNavigator();

const TAB_ICONS: Record<string, keyof typeof Ionicons.glyphMap> = {
  Player: 'musical-notes',
  Online: 'compass',
  "Qur'an": 'book',
  Worship: 'heart',
  Account: 'person',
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
  return (
    <View
      style={[
        styles.chrome,
        {
          backgroundColor: t.mode === 'dark' ? 'rgba(10, 12, 18, 0.55)' : 'rgba(255,255,255,0.6)',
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

function CustomTabBar({ state, navigation }: BottomTabBarProps) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.tabBarRoot, { borderTopColor: t.line, backgroundColor: t.bgElev }]}>
      <MiniPlayer />
      <View
        style={[
          styles.tabBar,
          { paddingBottom: Math.max(insets.bottom, 6) },
        ]}
      >
        {state.routes.map((route, index) => {
          const focused = state.index === index;
          const iconName = TAB_ICONS[route.name] ?? 'ellipse';
          const onPress = () => {
            const event = navigation.emit({
              type: 'tabPress',
              target: route.key,
              canPreventDefault: true,
            });
            if (!focused && !event.defaultPrevented) navigation.navigate(route.name);
          };
          return (
            <Pressable
              key={route.key}
              onPress={onPress}
              accessibilityRole="button"
              accessibilityState={focused ? { selected: true } : {}}
              accessibilityLabel={route.name}
              style={styles.tabItem}
            >
              <View
                style={[
                  styles.tabIconTile,
                  focused && {
                    overflow: 'hidden',
                    shadowColor: t.accent,
                    shadowOpacity: 0.45,
                    shadowRadius: 10,
                    elevation: 4,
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
                  name={iconName}
                  size={15}
                  color={focused ? '#0d0d10' : t.text3}
                />
              </View>
              <Text
                style={[
                  styles.tabLabel,
                  { color: focused ? t.accent : t.text3, fontFamily: t.fonts.uiBold },
                ]}
                numberOfLines={1}
              >
                {route.name.toUpperCase()}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

function OnlineTab() {
  // "Sign in" CTA inside the Online tab jumps to Account.
  const navigation = useNavigation<any>();
  return <OnlineScreen onRequestSignIn={() => navigation.navigate('Account')} />;
}

/* ---------------- Shell ---------------- */

function AppShell() {
  const t = useTheme();
  const navigationRef = useRef<any>(null);
  const [paletteOpen, setPaletteOpen] = useState(false);

  const navTheme = useMemo(() => {
    const base = t.mode === 'dark' ? DarkTheme : DefaultTheme;
    return {
      ...base,
      colors: {
        ...base.colors,
        background: t.bg,
        card: t.bgElev,
        text: t.text,
        primary: t.accent,
        border: t.line,
        notification: t.accent,
      },
    };
  }, [t]);

  const onNavigate = useCallback((route: string) => {
    navigationRef.current?.navigate(route);
  }, []);

  return (
    <NavigationContainer ref={navigationRef} theme={navTheme}>
      <View style={[styles.root, { backgroundColor: t.bg }]}>
        <AmbientScene />
        <ChromeBar onOpenPalette={() => setPaletteOpen(true)} />
        <View style={styles.navigator}>
          <Tab.Navigator
            tabBar={(props) => <CustomTabBar {...props} />}
            screenOptions={{
              headerShown: false,
              sceneStyle: { backgroundColor: 'transparent' },
            }}
          >
            <Tab.Screen name="Player" component={PlayerScreen} />
            <Tab.Screen name="Online" component={OnlineTab} />
            <Tab.Screen name="Qur'an" component={QuranScreen} />
            <Tab.Screen name="Worship" component={WorshipScreen} />
            <Tab.Screen name="Account" component={AccountScreen} />
          </Tab.Navigator>
        </View>
        <NowPlayingModal />
        <CommandPalette
          visible={paletteOpen}
          onClose={() => setPaletteOpen(false)}
          onNavigate={onNavigate}
        />
      </View>
      <StatusBar style={t.mode === 'dark' ? 'light' : 'dark'} />
    </NavigationContainer>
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
    <ThemeProvider>
      <SafeAreaProvider>
        <SessionProvider>
          <PlayerProvider>
            <AppShell />
          </PlayerProvider>
        </SessionProvider>
      </SafeAreaProvider>
    </ThemeProvider>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  navigator: {
    flex: 1,
  },
  chrome: {
    height: 40,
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
    width: 29,
    height: 29,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabLabel: {
    fontSize: 8,
    letterSpacing: 1.1,
  },
});
