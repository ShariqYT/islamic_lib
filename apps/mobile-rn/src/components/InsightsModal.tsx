/**
 * Insights — a quiet record of how you listen, kept on this device.
 * Bottom-sheet style overlay fed by AsyncStorage stats.
 */
import React, { useEffect, useMemo, useState } from 'react';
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
import Ionicons from '@expo/vector-icons/Ionicons';
import { useTheme } from '../theme/ThemeContext';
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
  const t = useTheme();
  const styles = useMemo(() => createStyles(t), [t]);
  const [summary, setSummary] = useState<StatsSummary | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    if (!visible) return;
    setSummary(null);
    setError(false);
    summarize().then(setSummary).catch(() => setError(true));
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
            <Text style={styles.subtitle}>Approximate listening time in 15-second intervals; plays count completed recordings. Kept on this device.</Text>
          </View>
          <Pressable onPress={onClose} hitSlop={12} style={styles.ghost} accessibilityLabel="Close">
            <Ionicons name="close" size={22} color={t.text2} />
          </Pressable>
        </View>

        {error ? (
          <Text style={styles.empty}>Could not read listening statistics from this device.</Text>
        ) : !summary ? (
          <ActivityIndicator color={t.accent} style={{ marginVertical: 28 }} />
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

const createStyles = (t: ReturnType<typeof useTheme>) =>
  StyleSheet.create({
    backdrop: {
      flex: 1,
      backgroundColor: 'rgba(0, 0, 0, 0.6)',
    },
    sheet: {
      backgroundColor: t.bgElev,
      borderTopLeftRadius: 22,
      borderTopRightRadius: 22,
      paddingHorizontal: 20,
      paddingBottom: 24,
      maxHeight: '78%',
      borderTopWidth: 1,
      borderColor: t.line,
    },
    grabber: {
      width: 40,
      height: 4,
      borderRadius: 2,
      backgroundColor: t.lineStrong,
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
      color: t.text3,
      fontSize: 9,
      fontFamily: t.fonts.uiBold,
      letterSpacing: 1.8,
      textTransform: 'uppercase',
    },
    title: {
      color: t.text,
      fontSize: 21,
      fontFamily: t.fonts.uiBold,
      letterSpacing: -0.5,
      marginTop: 3,
    },
    subtitle: {
      color: t.text2,
      fontSize: 12,
      marginTop: 3,
      maxWidth: 260,
    },
    ghost: {
      width: 40,
      height: 40,
      borderRadius: 11,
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
      backgroundColor: t.surface,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: t.line,
      borderRadius: 14,
      padding: 14,
    },
    cardEyebrow: {
      color: t.text3,
      fontSize: 8.5,
      fontFamily: t.fonts.uiBold,
      letterSpacing: 1.4,
    },
    cardValue: {
      color: t.text,
      fontSize: 23,
      fontFamily: t.fonts.uiBold,
      letterSpacing: -0.5,
      marginTop: 6,
      fontVariant: ['tabular-nums'],
    },
    cardSub: {
      color: t.text2,
      fontSize: 11,
      marginTop: 2,
    },
    sectionOverline: {
      color: t.text3,
      fontSize: 9,
      fontFamily: t.fonts.uiBold,
      letterSpacing: 1.8,
      marginTop: 18,
      marginBottom: 6,
    },
    empty: {
      color: t.text2,
      fontSize: 13,
      lineHeight: 19,
      paddingVertical: 10,
    },
    topRow: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingVertical: 9,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderColor: t.line,
      gap: 12,
    },
    rank: {
      color: t.accent,
      fontSize: 15,
      fontFamily: t.fonts.uiBold,
      width: 28,
      fontVariant: ['tabular-nums'],
    },
    topTitle: {
      color: t.text,
      fontSize: 13.5,
      fontFamily: t.fonts.uiSemiBold,
    },
    topArtist: {
      color: t.text2,
      fontSize: 11,
      marginTop: 2,
    },
    topTime: {
      color: t.text2,
      fontSize: 12,
      fontVariant: ['tabular-nums'],
    },
  });
