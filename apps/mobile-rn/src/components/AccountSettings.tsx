import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Linking, Pressable, Switch, Text, TextInput, View } from 'react-native';
import { useTheme } from '../theme/ThemeContext';
import { useSession } from '../auth/SessionContext';
import * as api from '../api';

/** Account actions that use the same authenticated API as the desktop app. */
export function AccountSettings() {
  const t = useTheme();
  const session = useSession();
  const [name, setName] = useState(session.profile?.name ?? '');
  const [digest, setDigest] = useState<boolean | null>(null);
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [deletePassword, setDeletePassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notifications, setNotifications] = useState<api.AccountNotification[]>([]);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [unread, setUnread] = useState(0);

  async function loadNotifications(p = 1) {
    const result = await api.listAccountNotifications(p);
    setNotifications(result.items); setPage(result.page); setPages(result.pages); setUnread(result.unread);
  }
  useEffect(() => {
    let active = true;
    api.getEmailPreferences().then(v => { if (active) setDigest(v); }).catch(() => { if (active) setError('Could not load email preferences.'); });
    api.listAccountNotifications(1).then(r => { if (active) { setNotifications(r.items); setPage(r.page); setPages(r.pages); setUnread(r.unread); } }).catch(() => { if (active) setError('Could not load notifications.'); });
    return () => { active = false; };
  }, []);
  async function run(action: () => Promise<void>) {
    if (busy) return;
    setBusy(true); setError('');
    try { await action(); } catch (e) { setError(e instanceof Error ? e.message : 'Request failed.'); }
    finally { setBusy(false); }
  }
  const text = { color: t.text, fontFamily: t.fonts.ui };
  const input = { color: t.text, backgroundColor: t.surface2, borderColor: t.lineStrong, borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, minHeight: 44 };
  const button = (label: string, action: () => void, disabled = false) => (
    <Pressable accessibilityRole="button" disabled={busy || disabled} onPress={action} style={{ padding: 12, borderRadius: 10, backgroundColor: t.accentSoft12, opacity: busy || disabled ? 0.5 : 1 }}><Text style={{ color: t.accent, fontFamily: t.fonts.uiBold }}>{label}</Text></Pressable>
  );
  const section = (title: string) => <Text accessibilityRole="header" style={{ ...text, fontFamily: t.fonts.uiBold, fontSize: 17, marginTop: 18 }}>{title}</Text>;
  return <View style={{ gap: 10 }}>
    {section('Profile & security')}
    <Text style={text}>{session.profile?.email ?? 'Signed in'}</Text>
    <TextInput accessibilityLabel="Display name" placeholder="Display name" placeholderTextColor={t.text3} value={name} onChangeText={setName} maxLength={100} style={input} />
    {button('Save display name', () => void run(async () => { await api.updateProfileName(name.trim()); await session.refresh(); Alert.alert('Profile updated'); }), name.trim().length < 2)}
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}><Text style={text}>Weekly digest email</Text><Switch accessibilityLabel="Weekly digest email" disabled={busy || digest === null} value={digest ?? false} onValueChange={v => void run(async () => { await api.setWeeklyDigest(v); setDigest(v); })} /></View>
    <TextInput accessibilityLabel="Current password" placeholder="Current password" placeholderTextColor={t.text3} secureTextEntry value={current} onChangeText={setCurrent} style={input} />
    <TextInput accessibilityLabel="New password" placeholder="New password (at least 12 characters)" placeholderTextColor={t.text3} secureTextEntry value={next} onChangeText={setNext} style={input} />
    {button('Change password', () => void run(async () => { await api.changePassword(current, next); setCurrent(''); setNext(''); await session.signOut(); Alert.alert('Password changed', 'Please sign in again with your new password.'); }), !current || next.length < 12 || current === next)}
    {button('Sign out all sessions', () => Alert.alert('Sign out all sessions?', 'This includes this device. You will need to sign in again.', [{ text: 'Cancel', style: 'cancel' }, { text: 'Sign out all', style: 'destructive', onPress: () => void run(async () => { await api.revokeAccountSessions(); await session.signOut(); }) }]))}
    <TextInput accessibilityLabel="Password for account deletion" placeholder="Password to delete account" placeholderTextColor={t.text3} secureTextEntry value={deletePassword} onChangeText={setDeletePassword} style={input} />
    {button('Delete account', () => Alert.alert('Delete account permanently?', 'Your account, favorites, playlists and history will be deleted. This cannot be undone.', [{ text: 'Cancel', style: 'cancel' }, { text: 'Delete', style: 'destructive', onPress: () => void run(async () => { await api.deleteOwnAccount(deletePassword); setDeletePassword(''); await session.signOut(); Alert.alert('Account deleted'); }) }]), !deletePassword)}
    {section('Notifications')}
    {button(`Mark all read (${unread} unread)`, () => void run(async () => { await api.markAccountNotificationsRead(); await loadNotifications(page); }), unread === 0)}
    {notifications.length === 0 && <Text style={text}>No notifications on this page.</Text>}
    {notifications.map(item => <View key={item.id} style={{ padding: 12, backgroundColor: t.surface2, borderRadius: 10 }}><Text style={{ ...text, fontFamily: t.fonts.uiBold }}>{item.readAt ? '' : '● '}{item.title}</Text><Text style={text}>{item.body}</Text></View>)}
    <View style={{ flexDirection: 'row', gap: 8 }}>{button('Previous', () => void run(() => loadNotifications(page - 1)), page <= 1)}{button('Next', () => void run(() => loadNotifications(page + 1)), page >= pages)}</View>
    {section('More account features')}
    <Text style={text}>These sections currently open the website. You may need to sign in there separately.</Text>
    {([['My library', '/library'], ['Reminders', '/reminders'], ['Creator studio', '/creator'], ['Support & reports', '/feedback'], ['Profile photo', '/profile']] as const).map(([label, path]) => <React.Fragment key={path}>{button(`${label} · open website`, () => void Linking.openURL(api.BASE + path).catch(() => setError('Could not open the website.')))}</React.Fragment>)}
    {busy && <ActivityIndicator color={t.accent} />}
    {!!error && <Text accessibilityRole="alert" style={{ color: '#ef4444' }}>{error}</Text>}
  </View>;
}
