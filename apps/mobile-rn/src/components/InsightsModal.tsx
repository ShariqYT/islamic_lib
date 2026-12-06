/**
 * Insights — a quiet record of how you listen, kept on this device.
 * Bottom-sheet style overlay fed by AsyncStorage stats.
 */
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  BackHandler,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { palette, serif } from '../theme';
import { summarize, type StatsSummary } from '../stats';

function formatListenTime(totalSeconds: number): string {
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  if (hours > 0) return `${hours}h ${minutes}m`;
  return `${minutes} min`;
}

export function InsightsModal({ visible, onClose, trackCount, favoriteCount }: {
  visible: boolean;
  onClose: () => void;
  trackCount: number;
  favoriteCount: number;
}) {
  const [summary, setSummary] = useState<StatsSummary | null>(null);

  useEffect(() => {
    if (!visible) return;
    setSummary(null);
    summarize().then(setSummary).catch(() => setSummary({ totalSeconds: 0, totalPlays: 0, top: [] }));
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      onClose();
      return true;
    });
    return () => sub.remove();
  }, [visible, onClose]);

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel="Close insights" />
      <View style={styles.sheet}>
        <View style={styles.grabber} />
        <View style={styles.headerRow}>
          <View>
            <Text style={styles.overline}>INSIGHTS</Text>
            <Text style={styles.title}>Insights</Text>
            <Text style={styles.subtitle}>A quiet record of how you listen, kept on this device.</Text>
          </View>
          <Pressable onPress={onClose} hitSlop={12} style={styles.ghost} accessibilityLabel="Close">
            <Ionicons name="close" size={22} color={palette.muted} />
          </Pressable>
        </View>

        {!summary ? (
          <ActivityIndicator color={palette.accent} style={{ marginVertical: 28 }} />
        ) : (
          <ScrollView showsVerticalScrollIndicator={false}>
            <View style={styles.cards}>
              <View style={styles.card}>
                <Text style={styles.cardEyebrow}>TIME LISTENING</Text>
                <Text style={styles.cardValue}>{formatListenTime(summary.totalSeconds)}</Text>
                <Text style={styles.cardSub}>{summary.totalPlays} plays</Text>
              </View>
              <View style={styles.card}>
                <Text style={styles.cardEyebrow}>LIBRARY</Text>
                <Text style={styles.cardValue}>{trackCount}</Text>
                <Text style={styles.cardSub}>{favoriteCount} favorites</Text>
              </View>
            </View>

            <Text style={styles.sectionOverline}>TOP RECORDINGS</Text>
            {summary.top.length === 0 ? (
              <Text style={styles.empty}>Nothing yet — your listening stats gather here as you play.</Text>
            ) : (
              summary.top.map((item, i) => (
                <View key={item.id} style={styles.topRow}>
                  <Text style={styles.rank}>{String(i + 1).padStart(2, '0')}</Text>
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text style={styles.topTitle} numberOfLines={1}>{item.title}</Text>
                    <Text style={styles.topArtist} numberOfLines={1}>{item.artist}</Text>
                  </View>
                  <Text style={styles.topTime}>{formatListenTime(item.secs)}</Text>
                </View>
              ))
            )}
            <View style={{ height: 18 }} />
          </ScrollView>
        )}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(4, 10, 8, 0.72)',
  },
  sheet: {
    backgroundColor: palette.surface,
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    paddingHorizontal: 20,
    paddingBottom: 24,
    maxHeight: '78%',
    borderTopWidth: 1,
    borderColor: palette.line,
  },
  grabber: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: palette.lineStrong,
    alignSelf: 'center',
    marginTop: 10,
    marginBottom: 12,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
  },
  overline: {
    color: palette.tertiary,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.6,
  },
  title: {
    color: palette.text,
    fontSize: 24,
    fontWeight: '700',
    fontFamily: serif,
    marginTop: 2,
  },
  subtitle: {
    color: palette.muted,
    fontSize: 12,
    marginTop: 3,
    maxWidth: 250,
  },
  ghost: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cards: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 14,
  },
  card: {
    flex: 1,
    backgroundColor: palette.surfaceElev,
    borderRadius: 14,
    padding: 14,
  },
  cardEyebrow: {
    color: palette.tertiary,
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 1.2,
  },
  cardValue: {
    color: palette.text,
    fontSize: 24,
    fontWeight: '700',
    marginTop: 6,
  },
  cardSub: {
    color: palette.muted,
    fontSize: 11,
    marginTop: 2,
  },
  sectionOverline: {
    color: palette.tertiary,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.6,
    marginTop: 18,
    marginBottom: 6,
  },
  empty: {
    color: palette.muted,
    fontSize: 13,
    lineHeight: 19,
    paddingVertical: 10,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 9,
    borderBottomWidth: 1,
    borderColor: palette.line,
    gap: 12,
  },
  rank: {
    color: palette.gold,
    fontSize: 15,
    fontWeight: '700',
    fontFamily: serif,
    width: 28,
  },
  topTitle: {
    color: palette.text,
    fontSize: 14,
    fontWeight: '600',
  },
  topArtist: {
    color: palette.muted,
    fontSize: 11,
    marginTop: 2,
  },
  topTime: {
    color: palette.muted,
    fontSize: 12,
  },
});
