/**
 * Account — sign in with your IslamicLib website account, manage the
 * weekly digest, change your password, sign out. Signed-out visitors see
 * a clear explanation of what an account unlocks.
 */
import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { palette, serif } from '../theme';
import { useSession } from '../auth/SessionContext';
import {
  changePassword,
  getEmailPreferences,
  setWeeklyDigest,
  unreadNotificationCount,
  markAllNotificationsRead,
} from '../api';

function SignInForm() {
  const session = useSession();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = useCallback(async () => {
    if (!email.trim() || !password) {
      setError('Enter your email and password.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await session.signIn(email, password);
    } catch (e: any) {
      setError(e?.message ?? 'Sign in failed. Check your email and password.');
    } finally {
      setBusy(false);
    }
  }, [email, password, session]);

  return (
    <ScrollView contentContainerStyle={styles.signinContent} keyboardShouldPersistTaps="handled">
      <View style={styles.hero}>
        <View style={styles.heroMoon}>
          <Ionicons name="moon" size={30} color={palette.gold} />
        </View>
        <Text style={styles.heroTitle}>Your account</Text>
        <Text style={styles.heroSub}>
          One account for the website, the desktop app and this player — sync your favorites and stream the full catalog.
        </Text>
      </View>

      <View style={styles.field}>
        <Text style={styles.fieldLabel}>EMAIL</Text>
        <TextInput
          style={styles.input}
          value={email}
          onChangeText={setEmail}
          placeholder="you@example.com"
          placeholderTextColor={palette.tertiary}
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="email-address"
          returnKeyType="next"
        />
      </View>
      <View style={styles.field}>
        <Text style={styles.fieldLabel}>PASSWORD</Text>
        <View style={styles.passwordRow}>
          <TextInput
            style={[styles.input, { flex: 1 }]}
            value={password}
            onChangeText={setPassword}
            placeholder="Your password"
            placeholderTextColor={palette.tertiary}
            secureTextEntry={!showPassword}
            autoCapitalize="none"
            returnKeyType="go"
            onSubmitEditing={submit}
          />
          <Pressable onPress={() => setShowPassword((v) => !v)} style={styles.eye} hitSlop={10} accessibilityLabel={showPassword ? 'Hide password' : 'Show password'}>
            <Ionicons name={showPassword ? 'eye-off' : 'eye'} size={20} color={palette.muted} />
          </Pressable>
        </View>
      </View>

      {error && <Text style={styles.errorText}>{error}</Text>}

      <Pressable style={[styles.goldButton, busy && styles.goldButtonDisabled]} onPress={submit} disabled={busy} accessibilityRole="button">
        {busy ? <ActivityIndicator color="#1E1408" /> : <Text style={styles.goldButtonText}>Sign in</Text>}
      </Pressable>

      <Text style={styles.finePrint}>
        New here? Create your account on the IslamicLib website — the email must be verified before signing in here.
      </Text>
    </ScrollView>
  );
}

function SignedInPanel() {
  const session = useSession();
  const [digest, setDigest] = useState<boolean | null>(null);
  const [unread, setUnread] = useState<number>(-1);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [passwordMsg, setPasswordMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    getEmailPreferences().then(setDigest).catch(() => setDigest(null));
    unreadNotificationCount().then(setUnread).catch(() => setUnread(-1));
  }, []);

  const toggleDigest = useCallback(async (value: boolean) => {
    setDigest(value);
    try {
      await setWeeklyDigest(value);
    } catch {
      setDigest(!value);
    }
  }, []);

  const submitPassword = useCallback(async () => {
    if (!currentPassword || newPassword.length < 8) {
      setPasswordMsg('Use your current password and a new password of at least 8 characters.');
      return;
    }
    setBusy(true);
    setPasswordMsg(null);
    try {
      await changePassword(currentPassword, newPassword);
      setCurrentPassword('');
      setNewPassword('');
      setPasswordMsg('Password updated.');
    } catch (e: any) {
      setPasswordMsg(e?.message ?? 'Could not change the password.');
    } finally {
      setBusy(false);
    }
  }, [currentPassword, newPassword]);

  return (
    <ScrollView contentContainerStyle={styles.signedInContent} showsVerticalScrollIndicator={false}>
      <View style={styles.profileCard}>
        <View style={styles.profileAvatar}>
          <Ionicons name="person" size={26} color={palette.gold} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.profileTitle}>Signed in</Text>
          <Text style={styles.profileSub}>Your favorites and listening history sync with the website.</Text>
        </View>
      </View>

      {unread > 0 && (
        <Pressable style={styles.noticeCard} onPress={() => markAllNotificationsRead().then(() => setUnread(0)).catch(() => {})}>
          <Ionicons name="notifications" size={18} color={palette.gold} />
          <Text style={styles.noticeText}>{unread} unread notification{unread === 1 ? '' : 's'} — tap to mark all read</Text>
        </Pressable>
      )}

      <Text style={styles.sectionOverline}>PREFERENCES</Text>
      <View style={styles.rowCard}>
        <View style={{ flex: 1 }}>
          <Text style={styles.rowTitle}>Weekly digest email</Text>
          <Text style={styles.rowSub}>New recordings and features, once a week.</Text>
        </View>
        <Switch
          value={digest ?? false}
          disabled={digest === null}
          onValueChange={toggleDigest}
          trackColor={{ false: palette.surface3, true: palette.accent }}
          thumbColor={digest ? palette.onAccent : '#EDE8DA'}
        />
      </View>

      <Text style={styles.sectionOverline}>CHANGE PASSWORD</Text>
      <View style={styles.rowCardColumn}>
        <TextInput
          style={styles.input}
          value={currentPassword}
          onChangeText={setCurrentPassword}
          placeholder="Current password"
          placeholderTextColor={palette.tertiary}
          secureTextEntry
          autoCapitalize="none"
        />
        <TextInput
          style={[styles.input, { marginTop: 10 }]}
          value={newPassword}
          onChangeText={setNewPassword}
          placeholder="New password (8+ characters)"
          placeholderTextColor={palette.tertiary}
          secureTextEntry
          autoCapitalize="none"
        />
        {passwordMsg && <Text style={styles.infoText}>{passwordMsg}</Text>}
        <Pressable style={styles.outlineButton} onPress={submitPassword} disabled={busy}>
          {busy ? <ActivityIndicator color={palette.accent} /> : <Text style={styles.outlineButtonText}>Update password</Text>}
        </Pressable>
      </View>

      <Pressable style={styles.signOutButton} onPress={session.signOut} accessibilityRole="button">
        <Ionicons name="log-out-outline" size={18} color="#E5A0A0" />
        <Text style={styles.signOutText}>Sign out</Text>
      </Pressable>
    </ScrollView>
  );
}

export function AccountScreen() {
  const session = useSession();
  return (
    <SafeAreaView style={styles.root} edges={['top']}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={styles.header}>
          <Text style={styles.overline}>ACCOUNT</Text>
          <Text style={styles.title}>{session.signedIn ? 'Your IslamicLib' : 'Sign in'}</Text>
        </View>
        {session.status === 'loading' ? (
          <ActivityIndicator color={palette.accent} style={{ marginTop: 60 }} />
        ) : session.signedIn ? (
          <SignedInPanel />
        ) : (
          <SignInForm />
        )}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: palette.base },
  header: { paddingHorizontal: 16, paddingTop: 12, paddingBottom: 4 },
  overline: { color: palette.tertiary, fontSize: 10, fontWeight: '800', letterSpacing: 1.8 },
  title: { color: palette.text, fontSize: 24, fontWeight: '700', fontFamily: serif, marginTop: 2 },
  signinContent: { paddingHorizontal: 22, paddingTop: 8, paddingBottom: 32 },
  hero: { alignItems: 'center', marginBottom: 22, marginTop: 4 },
  heroMoon: {
    width: 68, height: 68, borderRadius: 34,
    backgroundColor: palette.surface2, borderWidth: 1, borderColor: 'rgba(216,181,107,0.35)',
    alignItems: 'center', justifyContent: 'center', marginBottom: 14,
  },
  heroTitle: { color: palette.text, fontSize: 22, fontWeight: '700', fontFamily: serif },
  heroSub: { color: palette.muted, fontSize: 13, lineHeight: 19, textAlign: 'center', marginTop: 8, maxWidth: 300 },
  field: { marginBottom: 14 },
  fieldLabel: { color: palette.tertiary, fontSize: 10, fontWeight: '800', letterSpacing: 1.6, marginBottom: 6 },
  input: {
    height: 48, borderRadius: 14, backgroundColor: '#141F1B',
    borderWidth: 1, borderColor: palette.lineStrong,
    color: palette.text, fontSize: 14.5, paddingHorizontal: 15,
  },
  passwordRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  eye: { width: 40, height: 48, alignItems: 'center', justifyContent: 'center' },
  errorText: { color: '#E5A0A0', fontSize: 12.5, marginTop: 2, marginBottom: 4 },
  goldButton: {
    height: 52, borderRadius: 26, backgroundColor: palette.gold,
    alignItems: 'center', justifyContent: 'center', marginTop: 8,
  },
  goldButtonDisabled: { opacity: 0.7 },
  goldButtonText: { color: '#1E1408', fontSize: 15, fontWeight: '800', letterSpacing: 0.3 },
  finePrint: { color: palette.tertiary, fontSize: 11.5, lineHeight: 17, textAlign: 'center', marginTop: 16 },
  signedInContent: { paddingHorizontal: 18, paddingTop: 10, paddingBottom: 36 },
  profileCard: {
    flexDirection: 'row', alignItems: 'center', gap: 14,
    backgroundColor: palette.surfaceElev, borderRadius: 16, borderWidth: 1, borderColor: palette.line,
    padding: 16,
  },
  profileAvatar: {
    width: 54, height: 54, borderRadius: 27,
    backgroundColor: palette.surface2, alignItems: 'center', justifyContent: 'center',
    borderWidth: 1, borderColor: 'rgba(216,181,107,0.35)',
  },
  profileTitle: { color: palette.text, fontSize: 15, fontWeight: '700' },
  profileSub: { color: palette.muted, fontSize: 12, lineHeight: 17, marginTop: 3 },
  noticeCard: {
    flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 12,
    backgroundColor: 'rgba(216,181,107,0.10)', borderWidth: 1, borderColor: 'rgba(216,181,107,0.35)',
    borderRadius: 12, paddingHorizontal: 13, paddingVertical: 11,
  },
  noticeText: { flex: 1, color: palette.gold, fontSize: 12, lineHeight: 17 },
  sectionOverline: { color: palette.tertiary, fontSize: 10, fontWeight: '800', letterSpacing: 1.8, marginTop: 22, marginBottom: 8 },
  rowCard: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    backgroundColor: palette.surfaceElev, borderRadius: 16, borderWidth: 1, borderColor: palette.line, padding: 15,
  },
  rowCardColumn: {
    backgroundColor: palette.surfaceElev, borderRadius: 16, borderWidth: 1, borderColor: palette.line, padding: 15,
  },
  rowTitle: { color: palette.text, fontSize: 14.5, fontWeight: '600' },
  rowSub: { color: palette.muted, fontSize: 12, marginTop: 3 },
  infoText: { color: palette.muted, fontSize: 12, marginTop: 10 },
  outlineButton: {
    height: 46, borderRadius: 23, borderWidth: 1, borderColor: palette.accent,
    alignItems: 'center', justifyContent: 'center', marginTop: 12,
  },
  outlineButtonText: { color: palette.accent, fontWeight: '700', fontSize: 13.5 },
  signOutButton: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    marginTop: 22, height: 48, borderRadius: 24,
    borderWidth: 1, borderColor: 'rgba(229,160,160,0.4)',
  },
  signOutText: { color: '#E5A0A0', fontWeight: '700', fontSize: 13.5 },
});
