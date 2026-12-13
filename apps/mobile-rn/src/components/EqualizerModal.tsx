import React, { useMemo } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useTheme } from '../theme/ThemeContext';
import { withAlpha } from '../theme/tokens';
import { eqAvailable } from '../eq';
import { usePlayer } from '../player/PlayerContext';
import { EqPanel } from './EqPanel';

export function EqualizerModal({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const t = useTheme();
  const player = usePlayer();
  const available = useMemo(() => eqAvailable(), []);
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
        <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel="Close equalizer" />
        <View style={[styles.sheet, { backgroundColor: t.bgElev, borderColor: t.line }]}>
          <View style={styles.grabber} />
          <View style={styles.header}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.eyebrow, { color: t.accent, fontFamily: t.fonts.uiBold }]}>SOUND STUDIO</Text>
              <Text style={[styles.title, { color: t.text, fontFamily: t.fonts.uiBold }]}>Equalizer</Text>
            </View>
            <Pressable onPress={onClose} hitSlop={10} style={[styles.close, { borderColor: t.line, backgroundColor: withAlpha(t.text, 0.05) }]} accessibilityLabel="Close equalizer">
              <Ionicons name="close" size={19} color={t.text2} />
            </Pressable>
          </View>
          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 22 }}>
            {available ? (
              <EqPanel snapshot={player.eq} onSetBand={player.setEqBand} onApplyPreset={player.applyEqPreset} onSetEnabled={player.setEqEnabled} onReset={player.resetEq} />
            ) : (
              <View style={[styles.unavailable, { borderColor: t.line, backgroundColor: withAlpha(t.text, 0.035) }]}>
                <Ionicons name="options-outline" size={24} color={t.text3} />
                <Text style={[styles.unavailableTitle, { color: t.text, fontFamily: t.fonts.uiSemiBold }]}>Equalizer unavailable</Text>
                <Text style={[styles.unavailableCopy, { color: t.text2, fontFamily: t.fonts.ui }]}>This Android device does not provide a compatible system equalizer.</Text>
              </View>
            )}
          </ScrollView>
        </View>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, justifyContent: 'flex-end' },
  backdrop: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: 'rgba(0,0,0,0.58)' },
  sheet: { width: '100%', maxWidth: 720, alignSelf: 'center', borderTopLeftRadius: 28, borderTopRightRadius: 28, borderWidth: 1, paddingHorizontal: 18, paddingTop: 10, paddingBottom: 8, maxHeight: '82%' },
  grabber: { alignSelf: 'center', width: 38, height: 4, borderRadius: 4, backgroundColor: 'rgba(150,150,165,0.48)', marginBottom: 14 },
  header: { flexDirection: 'row', alignItems: 'center', marginBottom: 15 },
  eyebrow: { fontSize: 9, letterSpacing: 1.8 },
  title: { fontSize: 24, letterSpacing: -0.6, marginTop: 2 },
  close: { width: 40, height: 40, borderRadius: 14, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  unavailable: { minHeight: 180, borderRadius: 18, borderWidth: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 9 },
  unavailableTitle: { fontSize: 14 },
  unavailableCopy: { fontSize: 12, textAlign: 'center', lineHeight: 18, maxWidth: 260 },
});
