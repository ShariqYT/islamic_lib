/**
 * Command palette — desktop Ctrl+K idiom. Quick navigation and playback
 * actions on a filtered keyboard-first list.
 */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BackHandler,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { BlurView } from 'expo-blur';
import { useTheme, useThemeActions } from '../theme/ThemeContext';
import { withAlpha } from '../theme/tokens';
import { usePlayer } from '../player/PlayerContext';

type Action = {
  id: string;
  group: 'Go to' | 'Playback' | 'Appearance';
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
  hint?: string;
  keywords: string;
  run: () => void;
};

export function CommandPalette({
  visible,
  onClose,
  onNavigate,
}: {
  visible: boolean;
  onClose: () => void;
  onNavigate: (route: string) => void;
}) {
  const t = useTheme();
  const { powerMode } = useThemeActions();
  const player = usePlayer();
  const [query, setQuery] = useState('');
  const inputRef = useRef<any>(null);

  useEffect(() => {
    if (!visible) return;
    setQuery('');
    const timer = setTimeout(() => inputRef.current?.focus(), 80);
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      onClose();
      return true;
    });
    return () => {
      clearTimeout(timer);
      sub.remove();
    };
  }, [visible, onClose]);

  const actions = useMemo<Action[]>(
    () => [
      { id: 'nav-home', group: 'Go to', label: 'Home (Discover)', icon: 'home-outline', hint: '1', keywords: 'home discover dashboard trending', run: () => onNavigate('Home') },
      { id: 'nav-player', group: 'Go to', label: 'Your Library', icon: 'musical-notes-outline', hint: '2', keywords: 'library player nasheeds recordings', run: () => onNavigate('Player') },
      { id: 'nav-online', group: 'Go to', label: 'Online catalog', icon: 'compass-outline', hint: '3', keywords: 'online stream catalog trending', run: () => onNavigate('Online') },
      { id: 'nav-quran', group: 'Go to', label: "Qur'an", icon: 'book-outline', hint: '4', keywords: 'quran surah verse recitation', run: () => onNavigate("Qur'an") },
      { id: 'nav-worship', group: 'Go to', label: 'Daily Practice — dhikr & qibla', icon: 'moon-outline', hint: '5', keywords: 'worship dhikr dua hisn prayer qibla hijri', run: () => onNavigate('Worship') },
      { id: 'nav-settings', group: 'Go to', label: 'Settings', icon: 'settings-outline', hint: '6', keywords: 'settings account sign in sync appearance report', run: () => onNavigate('Settings') },
      { id: 'nav-tour', group: 'Go to', label: 'Take the guided tour', icon: 'compass-outline', hint: 'T', keywords: 'tour guide walkthrough help', run: () => onNavigate('Tour') },
      { id: 'nav-onboarding', group: 'Go to', label: 'Welcome & Onboarding', icon: 'person-circle-outline', hint: 'O', keywords: 'onboarding welcome sign in login features', run: () => onNavigate('Onboarding') },
      { id: 'nav-report', group: 'Go to', label: 'Report a bug or suggestion', icon: 'bug-outline', hint: 'B', keywords: 'bug report feedback issue crash suggestion', run: () => onNavigate('Report') },
      { id: 'play-toggle', group: 'Playback', label: player.isPlaying ? 'Pause' : 'Play', icon: player.isPlaying ? 'pause' : 'play', keywords: 'play pause toggle', run: () => player.toggle() },
      { id: 'play-next', group: 'Playback', label: 'Next recording', icon: 'play-skip-forward', keywords: 'next skip forward', run: () => player.next() },
      { id: 'play-prev', group: 'Playback', label: 'Previous recording', icon: 'play-skip-back', keywords: 'previous back', run: () => player.previous() },
      { id: 'play-shuffle', group: 'Playback', label: player.shuffle ? 'Shuffle: on' : 'Shuffle: off', icon: 'shuffle', keywords: 'shuffle random', run: () => player.toggleShuffle() },
      { id: 'appearance', group: 'Appearance', label: 'Appearance & materials…', icon: 'color-palette-outline', hint: 'A', keywords: 'appearance theme material atmosphere accent dark light', run: () => onNavigate('Settings') },
    ],
    [onNavigate, player],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return actions;
    return actions.filter((a) => `${a.label} ${a.keywords}`.toLowerCase().includes(q));
  }, [actions, query]);

  const groups = useMemo(() => {
    const order: Action['group'][] = ['Go to', 'Playback', 'Appearance'];
    return order
      .map((name) => ({ name, items: filtered.filter((a) => a.group === name) }))
      .filter((g) => g.items.length > 0);
  }, [filtered]);

  const run = (action: Action) => {
    action.run();
    onClose();
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel="Close palette">
        {powerMode === 'power-saver' ? (
          <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(6, 8, 14, 0.72)' }]} />
        ) : (
          <BlurView intensity={18} tint="dark" style={StyleSheet.absoluteFill} />
        )}
        <View style={styles.drop} />
      </Pressable>
      <View pointerEvents="box-none" style={styles.panelWrap}>
        <View
          style={[
            styles.panel,
            { backgroundColor: t.bgElev, borderColor: withAlpha(t.text, 0.17), shadowColor: t.accent },
          ]}
        >
          <View style={[styles.inputRow, { borderBottomColor: t.line }]}>
            <Ionicons name="search" size={17} color={t.accent} />
            <TextInput
              ref={inputRef}
              style={{ flex: 1, color: t.text, fontSize: 15, fontFamily: t.fonts.ui, paddingVertical: 0, marginLeft: 10 }}
              placeholder="Type a command or search…"
              placeholderTextColor={t.text3}
              value={query}
              onChangeText={setQuery}
              autoCorrect={false}
              autoCapitalize="none"
              returnKeyType="go"
              onSubmitEditing={() => filtered[0] && run(filtered[0])}
            />
            <Pressable onPress={onClose} hitSlop={10} style={[styles.esc, { borderColor: t.line, backgroundColor: withAlpha(t.text, 0.06) }]}>
              <Text style={{ color: t.text3, fontSize: 10, fontFamily: t.fonts.uiSemiBold }}>ESC</Text>
            </Pressable>
          </View>
          <ScrollView keyboardShouldPersistTaps="handled" style={{ maxHeight: 380 }}>
            {groups.map((group) => (
              <View key={group.name} style={styles.group}>
                <Text style={[styles.groupTitle, { color: t.text3 }]}>{group.name.toUpperCase()}</Text>
                {group.items.map((item) => (
                  <Pressable
                    key={item.id}
                    style={({ pressed }) => [styles.item, { backgroundColor: pressed ? t.accentSoft12 : 'transparent' }]}
                    onPress={() => run(item)}
                    accessibilityRole="button"
                  >
                    <View style={[styles.itemIcon, { backgroundColor: withAlpha(t.text, 0.05) }]}>
                      <Ionicons name={item.icon} size={15} color={t.text2} />
                    </View>
                    <Text style={[styles.itemLabel, { color: t.text }]}>{item.label}</Text>
                    {item.hint ? <Text style={[styles.itemHint, { color: t.text3, borderColor: t.line }]}>{item.hint}</Text> : null}
                  </Pressable>
                ))}
              </View>
            ))}
            {groups.length === 0 && (
              <Text style={[styles.empty, { color: t.text3 }]}>No commands match “{query.trim()}”</Text>
            )}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(4, 6, 10, 0.55)',
  },
  drop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 140,
    backgroundColor: 'rgba(0,0,0,0.25)',
  },
  panelWrap: {
    position: 'absolute',
    top: 64,
    left: 0,
    right: 0,
    alignItems: 'center',
  },
  panel: {
    width: '92%',
    maxWidth: 430,
    borderRadius: 16,
    borderWidth: 1,
    overflow: 'hidden',
    shadowOpacity: 0.35,
    shadowRadius: 30,
    shadowOffset: { width: 0, height: 16 },
    elevation: 12,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    height: 52,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  esc: {
    borderWidth: 1,
    borderRadius: 6,
    paddingHorizontal: 7,
    paddingVertical: 3,
  },
  group: {
    paddingHorizontal: 10,
    paddingTop: 10,
    paddingBottom: 4,
  },
  groupTitle: {
    fontSize: 9,
    letterSpacing: 1.8,
    fontFamily: 'Inter-Bold',
    paddingHorizontal: 6,
    marginBottom: 4,
  },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 40,
    paddingHorizontal: 8,
    borderRadius: 10,
    gap: 10,
  },
  itemIcon: {
    width: 28,
    height: 28,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  itemLabel: {
    flex: 1,
    fontSize: 13,
    fontFamily: 'Inter-Medium',
  },
  itemHint: {
    fontSize: 10,
    fontFamily: 'Inter-SemiBold',
    borderWidth: 1,
    borderRadius: 5,
    paddingHorizontal: 6,
    paddingVertical: 2,
    overflow: 'hidden',
  },
  empty: {
    textAlign: 'center',
    paddingVertical: 26,
    fontSize: 12.5,
  },
});
