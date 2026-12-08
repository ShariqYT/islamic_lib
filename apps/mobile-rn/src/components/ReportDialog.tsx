/**
 * Report a problem — the same flow the desktop app has: UI bugs, errors,
 * crash reports and suggestions go straight to the team with an automatic
 * diagnostics block attached (app version, platform, atmosphere, current
 * screen, recent session sign-in state).
 */
import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  BackHandler,
  KeyboardAvoidingView,
  Linking,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import Constants from 'expo-constants';
import { useTheme } from '../theme/ThemeContext';
import { withAlpha } from '../theme/tokens';
import { useSession } from '../auth/SessionContext';
import { submitFeedback } from '../api';

const KINDS = [
  { value: 'ui', label: 'UI bug — layout, buttons or visuals', kind: 'SITE' as const },
  { value: 'error', label: 'Error or crash', kind: 'SITE' as const },
  { value: 'suggestion', label: 'Suggestion or idea', kind: 'OTHER' as const },
  { value: 'content', label: 'Content — lyrics, artwork or audio', kind: 'SITE' as const },
  { value: 'other', label: 'Something else', kind: 'OTHER' as const },
] as const;

export function ReportDialog({
  visible,
  onClose,
  page = '/settings',
}: {
  visible: boolean;
  onClose: () => void;
  page?: string;
}) {
  const t = useTheme();
  const styles = useMemo(() => createStyles(t), [t]);
  const session = useSession();
  const theme = useTheme();
  const themeId = theme.themeId;
  const material = theme.material;
  const appearanceMode = theme.appearanceMode;
  const [kindIndex, setKindIndex] = useState(0);
  const [message, setMessage] = useState('');
  const [email, setEmail] = useState('');
  const [sending, setSending] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!visible) return;
    setKindIndex(0);
    setMessage('');
    setEmail('');
    setSending(false);
    setNotice(null);
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      onClose();
      return true;
    });
    return () => sub.remove();
  }, [visible, onClose]);

  const diagnostics = useMemo(
    () =>
      [
        `IslamicLib Player (Android) v${Constants.expoConfig?.version ?? '1.0.0'}`,
        `page: ${page} · atmosphere: ${themeId} (${appearanceMode}) · material: ${material}`,
        `platform: ${Platform.OS} ${Platform.Version} · signed in: ${session.signedIn ? 'yes' : 'no'}`,
      ].join('\n'),
    [page, themeId, appearanceMode, material, session.signedIn],
  );

  const canSend = message.trim().length >= 10 && !sending;
  const send = async () => {
    if (!canSend) return;
    setSending(true);
    setNotice(null);
    const kind = KINDS[kindIndex];
    try {
      await submitFeedback({
        kind: kind.kind,
        page,
        label: `Android app — ${kind.label}`,
        message,
        email: session.signedIn ? undefined : email,
        diagnostics,
      });
      setNotice('Thank you — your report was sent.');
      setTimeout(onClose, 900);
    } catch (e) {
      setNotice(e instanceof Error ? e.message : 'Could not send the report.');
      setSending(false);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.flex}>
        <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel="Close" />
        <View style={styles.sheet}>
          <View style={styles.grabber} />
          <View style={styles.headerRow}>
            <View style={styles.headerIcon}>
              <Ionicons name="bug-outline" size={17} color={t.accent} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.overline}>SUPPORT</Text>
              <Text style={styles.title}>Report a problem</Text>
            </View>
            <Pressable onPress={onClose} hitSlop={12} style={styles.ghost} accessibilityLabel="Close">
              <Ionicons name="close" size={22} color={t.text2} />
            </Pressable>
          </View>

          <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
            <Text style={styles.lede}>
              Found a visual bug, a crash or something that feels off? Tell us — a small
              diagnostics block (app version, platform, screen) is attached automatically.
            </Text>

            <Text style={styles.label}>What is this about?</Text>
            <View style={styles.kindWrap}>
              {KINDS.map((kind, i) => {
                const active = i === kindIndex;
                return (
                  <Pressable
                    key={kind.value}
                    onPress={() => setKindIndex(i)}
                    style={[styles.kindChip, active && styles.kindChipActive]}
                    accessibilityRole="button"
                    accessibilityState={active ? { selected: true } : {}}
                  >
                    <Text style={[styles.kindChipText, active && styles.kindChipTextActive]}>
                      {kind.label.split(' — ')[0]}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <Text style={styles.label}>What happened? (at least 10 characters)</Text>
            <TextInput
              style={styles.input}
              value={message}
              onChangeText={setMessage}
              multiline
              numberOfLines={4}
              placeholder="The player overlaps the tab bar when…"
              placeholderTextColor={t.text3}
              textAlignVertical="top"
              accessibilityLabel="Describe the problem"
            />

            {!session.signedIn && (
              <>
                <Text style={styles.label}>Email (optional, for follow-ups)</Text>
                <TextInput
                  style={[styles.input, styles.singleLine]}
                  value={email}
                  onChangeText={setEmail}
                  placeholder="you@example.com"
                  placeholderTextColor={t.text3}
                  autoCapitalize="none"
                  autoComplete="email"
                  inputMode="email"
                  accessibilityLabel="Your email (optional)"
                />
              </>
            )}

            <Text style={styles.diagnostics}>{diagnostics}</Text>

            {notice && (
              <Text style={[styles.notice, notice.startsWith('Thank') ? styles.noticeGood : styles.noticeBad]}>
                {notice}
              </Text>
            )}

            <View style={{ gap: 8, marginTop: 4 }}>
              <Pressable
                onPress={send}
                disabled={!canSend}
                style={({ pressed }) => [styles.sendButton, !canSend && styles.sendDisabled, pressed && canSend && { opacity: 0.9 }]}
                accessibilityLabel="Send report"
                accessibilityRole="button"
              >
                {sending ? (
                  <ActivityIndicator color="#ffffff" />
                ) : (
                  <>
                    <Ionicons name="send" size={15} color="#ffffff" />
                    <Text style={[styles.sendText, { color: '#ffffff' }]}>Send report</Text>
                  </>
                )}
              </Pressable>

              <Pressable
                onPress={() => {
                  const kind = KINDS[kindIndex];
                  // Cap what is prefilled: the message is user text and an
                  // over-long URL can be rejected by the OS handler.
                  const issueTitle = encodeURIComponent(`[Android · ${kind.value.toUpperCase()}] ${message.trim().slice(0, 60) || kind.label}`);
                  const issueBody = encodeURIComponent(
                    `${message.trim().slice(0, 1500) || '(Describe the issue here)'}\n\n---\n\`\`\`\n${diagnostics.slice(0, 1200)}\n\`\`\``,
                  );
                  Linking.openURL(`https://github.com/ShariqYT/islamic_lib/issues/new?title=${issueTitle}&body=${issueBody}`).catch(() => {});
                }}
                style={({ pressed }) => [
                  {
                    height: 44,
                    borderRadius: 14,
                    borderWidth: 1,
                    borderColor: t.lineStrong,
                    backgroundColor: t.surface2,
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 8,
                    overflow: 'hidden',
                  },
                  pressed && { opacity: 0.85 },
                ]}
                accessibilityLabel="Open issue on GitHub"
                accessibilityRole="button"
              >
                <Ionicons name="logo-github" size={16} color={t.text} />
                <Text style={{ color: t.text, fontSize: 13, fontFamily: t.fonts.uiBold }}>
                  Open on GitHub Issues
                </Text>
              </Pressable>
            </View>
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const createStyles = (t: ReturnType<typeof useTheme>) =>
  StyleSheet.create({
    flex: { flex: 1 },
    backdrop: {
      ...StyleSheet.absoluteFill,
      backgroundColor: 'rgba(4, 6, 11, 0.62)',
    },
    sheet: {
      position: 'absolute',
      left: 0,
      right: 0,
      bottom: 0,
      maxHeight: '88%',
      borderTopLeftRadius: 26,
      borderTopRightRadius: 26,
      backgroundColor: t.bgElev,
      borderWidth: StyleSheet.hairlineWidth,
      borderBottomWidth: 0,
      borderColor: t.line,
      paddingHorizontal: 18,
      paddingBottom: 26,
      paddingTop: 10,
    },
    grabber: {
      alignSelf: 'center',
      width: 40,
      height: 4,
      borderRadius: 2,
      backgroundColor: withAlpha(t.text, 0.22),
      marginBottom: 10,
    },
    headerRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      marginBottom: 6,
    },
    headerIcon: {
      width: 38,
      height: 38,
      borderRadius: 12,
      backgroundColor: t.accentSoft12,
      alignItems: 'center',
      justifyContent: 'center',
    },
    overline: {
      color: t.text3,
      fontSize: 8,
      fontFamily: t.fonts.uiBold,
      letterSpacing: 1.6,
    },
    title: {
      color: t.text,
      fontSize: 17,
      fontFamily: t.fonts.uiBold,
      letterSpacing: -0.3,
    },
    ghost: {
      width: 40,
      height: 40,
      alignItems: 'center',
      justifyContent: 'center',
    },
    lede: {
      color: t.text2,
      fontSize: 12,
      fontFamily: t.fonts.ui,
      lineHeight: 17,
      marginBottom: 4,
    },
    label: {
      color: t.text3,
      fontSize: 9,
      fontFamily: t.fonts.uiBold,
      letterSpacing: 1.3,
      marginTop: 14,
      marginBottom: 6,
      textTransform: 'uppercase',
    },
    kindWrap: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 6,
    },
    kindChip: {
      paddingHorizontal: 12,
      height: 30,
      borderRadius: 15,
      borderWidth: 1,
      borderColor: t.line,
      backgroundColor: t.surface2,
      alignItems: 'center',
      justifyContent: 'center',
    },
    kindChipActive: {
      backgroundColor: t.accentSoft12,
      borderColor: withAlpha(t.accent, 0.4),
    },
    kindChipText: {
      color: t.text2,
      fontSize: 11,
      fontFamily: t.fonts.uiMedium,
    },
    kindChipTextActive: {
      color: t.accent,
    },
    input: {
      backgroundColor: t.surface2,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: t.line,
      borderRadius: 13,
      paddingHorizontal: 14,
      paddingVertical: 12,
      minHeight: 88,
      color: t.text,
      fontSize: 13,
      fontFamily: t.fonts.ui,
    },
    singleLine: {
      minHeight: 0,
      height: 46,
    },
    diagnostics: {
      color: t.text3,
      fontSize: 9.5,
      fontFamily: t.fonts.ui,
      lineHeight: 14,
      marginTop: 14,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: t.line,
      borderRadius: 10,
      padding: 10,
      backgroundColor: withAlpha(t.text, 0.03),
    },
    notice: {
      fontSize: 12,
      fontFamily: t.fonts.uiMedium,
      marginTop: 12,
      textAlign: 'center',
    },
    noticeGood: { color: '#7ce0a3' },
    noticeBad: { color: '#ff9d9d' },
    sendButton: {
      marginTop: 16,
      height: 48,
      borderRadius: 14,
      backgroundColor: t.accent,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
    },
    sendDisabled: {
      opacity: 0.45,
    },
    sendText: {
      color: '#101014',
      fontSize: 13,
      fontFamily: t.fonts.uiBold,
      letterSpacing: 0.3,
    },
  });
