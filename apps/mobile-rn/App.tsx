/**
 * IslamicLib Player — app shell.
 * 5-tab flush bottom bar (Player / Online / Qur'an / Worship / Account),
 * slim floating mini player above it, immersive Now Playing stage.
 */
import React from 'react';
import { StyleSheet, View, Text } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { NavigationContainer, DarkTheme, useNavigation } from '@react-navigation/native';
import {
  createBottomTabNavigator,
  BottomTabBar,
  type BottomTabBarProps,
} from '@react-navigation/bottom-tabs';
import { Ionicons } from '@expo/vector-icons';
import { SessionProvider } from './src/auth/SessionContext';
import { PlayerProvider } from './src/player/PlayerContext';
import { NowPlayingModal } from './src/components/NowPlayingModal';
import { MiniPlayer } from './src/components/MiniPlayer';
import { PlayerScreen } from './src/screens/PlayerScreen';
import { OnlineScreen } from './src/screens/OnlineScreen';
import { QuranScreen } from './src/screens/QuranScreen';
import { WorshipScreen } from './src/screens/WorshipScreen';
import { AccountScreen } from './src/screens/AccountScreen';
import { palette } from './src/theme';

const Tab = createBottomTabNavigator();

const TAB_ICONS: Record<string, keyof typeof Ionicons.glyphMap> = {
  Player: 'musical-notes',
  Online: 'compass',
  "Qur'an": 'book',
  Worship: 'heart',
  Account: 'person',
};

function CustomTabBar(props: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  return (
    <View style={styles.tabBarRoot}>
      <MiniPlayer />
      <View style={[styles.hairline, { opacity: 0.9 }]} />
      <BottomTabBar
        {...props}
        style={[
          styles.tabBar,
          { paddingBottom: Math.max(insets.bottom, 6), height: 60 + Math.max(insets.bottom, 6) },
        ]}
      />
    </View>
  );
}

function OnlineTab() {
  // "Sign in" CTA inside the Online tab jumps to Account.
  const navigation = useNavigation<any>();
  return <OnlineScreen onRequestSignIn={() => navigation.navigate('Account')} />;
}

const navTheme = {
  ...DarkTheme,
  colors: {
    ...DarkTheme.colors,
    background: palette.base,
    card: '#0C1813',
    text: palette.text,
    primary: palette.accent,
    border: palette.line,
    notification: palette.gold,
  },
};

export default function App() {
  return (
    <SafeAreaProvider>
      <SessionProvider>
        <PlayerProvider>
          <NavigationContainer theme={navTheme}>
            <View style={styles.root}>
              <Tab.Navigator
                tabBar={(props) => <CustomTabBar {...props} />}
                screenOptions={({ route }) => ({
                  headerShown: false,
                  sceneStyle: { backgroundColor: palette.base },
                  tabBarLabel: ({ focused, color }) => (
                    <Text style={[styles.tabLabel, { color: focused ? palette.accent : palette.tertiary }]}>
                      {route.name}
                    </Text>
                  ),
                  tabBarIcon: ({ focused }) => (
                    <Ionicons
                      name={TAB_ICONS[route.name] ?? 'ellipse'}
                      size={22}
                      color={focused ? palette.accent : palette.tertiary}
                    />
                  ),
                })}
              >
                <Tab.Screen name="Player" component={PlayerScreen} />
                <Tab.Screen name="Online" component={OnlineTab} />
                <Tab.Screen name="Qur'an" component={QuranScreen} />
                <Tab.Screen name="Worship" component={WorshipScreen} />
                <Tab.Screen name="Account" component={AccountScreen} />
              </Tab.Navigator>
              <NowPlayingModal />
            </View>
          </NavigationContainer>
        </PlayerProvider>
      </SessionProvider>
      <StatusBar style="light" />
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: palette.base,
  },
  tabBarRoot: {
    backgroundColor: '#0C1813',
  },
  hairline: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: 'rgba(216, 181, 107, 0.35)', // gold hairline
  },
  tabBar: {
    backgroundColor: '#0C1813',
    borderTopWidth: 0,
    elevation: 0,
    paddingTop: 6,
  },
  tabLabel: {
    fontSize: 9.5,
    fontWeight: '700',
    letterSpacing: 0.4,
    marginTop: -2,
  },
});
