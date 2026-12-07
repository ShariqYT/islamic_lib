/**
 * Settings — SIGNED IN (identity, digest, password), ACCOUNT (report a
 * problem, library sync) and THE ROOM (appearance, saved on this device).
 * Signed-out state shows a compact sign-in panel plus appearance.
 */
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Linking,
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
import { LinearGradient } from 'expo-linear-gradient';
import { useTheme, useThemeActions } from '../theme/ThemeContext';
import { ATMOSPHERES, ALL_ACCENTS, SURFACE_MATERIALS, mix, withAlpha, type AppearanceMode, type SurfaceMaterial, type ThemeId } from '../theme/tokens';
import { useSession } from '../auth/SessionContext';
import {
  changePassword,
  getEmailPreferences,
  setWeeklyDigest,
  unreadNotificationCount,
  markAllNotificationsRead,
} from '../api';
import { ReportDialog } from '../components/ReportDialog';
import { Surface } from '../components/Surface';
import { PrimaryButton, SectionHeader, Overline } from '../components/ui';
import { EqPanel } from '../components/EqPanel';
import {
  APP_VERSION,
  checkForMobileUpdates,
  getLastMobileUpdateCheck,
  GITHUB_RELEASES_URL,
  type MobileUpdateCheckResult,
} from '../updater';
import { VISUALIZER_MODES } from '../components/AudioVisualizer';
import { usePlayer } from '../player/PlayerContext';

/* ================= Appearance (THE ROOM) ================= */

function MaterialThumb({ id }: { id: SurfaceMaterial }) {
  const t = useTheme();
  const base = t.surface;
  const common = {
    width: '100%' as const,
    height: 46,
    borderRadius: 8,
    overflow: 'hidden' as const,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: t.line,
  };
  switch (id) {
    case 'soft':
      return <View style={[common, { backgroundColor: base }]} />;
    case 'glass':
      return (
        <LinearGradient colors={['rgba(255,255,255,0.16)', 'rgba(255,255,255,0.03)']} style={common}>
          <View style={thumbStyles.sheet} />
        </LinearGradient>
      );
    case 'acrylic':
      return (
        <LinearGradient colors={[withAlpha(t.accent, 0.34), withAlpha(t.accent, 0.1)]} style={common}>
          <View style={thumbStyles.sheet} />
        </LinearGradient>
      );
    case 'frost':
      return (
        <LinearGradient colors={['rgba(157,184,216,0.4)', 'rgba(157,184,216,0.12)']} style={common}>
          <View style={thumbStyles.sheet} />
        </LinearGradient>
      );
    case 'clay':
      return (
        <View
          style={[
            common,
            {
              backgroundColor: base,
              borderColor: 'rgba(255,255,255,0.09)',
              shadowColor: '#000',
              shadowOpacity: 0.4,
              shadowRadius: 5,
              shadowOffset: { width: 0, height: 3 },
              elevation: 3,
            },
          ]}
        />
      );
    case 'paper':
      return <View style={[common, { backgroundColor: t.bgElev, borderColor: t.line }]} />;
    case 'prismatic':
      return (
        <LinearGradient
          colors={[withAlpha(t.accent, 0.75), '#8dd6c7', '#fa8baf', withAlpha(t.accent, 0.75)]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={[common, { padding: 1.5 }]}
        >
          <View style={{ flex: 1, borderRadius: 7, backgroundColor: t.bgElev }} />
        </LinearGradient>
      );
    case 'slate':
      return (
        <LinearGradient colors={['rgba(255,255,255,0.09)', 'rgba(255,255,255,0.0)']} style={[common, { backgroundColor: t.bgElev }]} />
      );
    case 'walnut':
      return (
        <LinearGradient
          colors={['#4a3421', '#33241a', '#553d28', '#2b1f16', '#4a3421']}
          locations={[0, 0.28, 0.5, 0.74, 1]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={common}
        />
      );
  }
}
const thumbStyles = StyleSheet.create({
  sheet: {
    flex: 1,
    borderRadius: 8,
    backgroundColor: 'rgba(255,255,255,0.08)',
    margin: 6,
  },
});

function AtmosphereGrid({ mode }: { mode: 'dark' | 'light' }) {
  const t = useTheme();
  const { setTheme } = useThemeActions();
  const styles = useMemo(() => createGridStyles(t), [t]);
  const items = ATMOSPHERES.filter((a) => a.mode === mode);
  return (
    <View style={{ marginTop: 14 }}>
      <View style={styles.gridHeader}>
        <Overline>{mode === 'dark' ? 'DARK ATMOSPHERES' : 'LIGHT ATMOSPHERES'}</Overline>
        <Text style={{ color: t.text3, fontSize: 9.5 }}>
          {mode === 'dark' ? 'Deep, low-glare tones' : 'Bright, high-clarity surfaces'}
        </Text>
      </View>
      <View style={styles.grid}>
        {items.map((a) => {
          const chosen = t.themeId === a.id;
          return (
            <Pressable
              key={a.id}
              style={[styles.themeChoice, chosen && styles.themeChoiceChosen]}
              onPress={() => setTheme(a.id as ThemeId)}
              accessibilityRole="button"
              accessibilityState={{ selected: chosen }}
            >
              {chosen && (
                <View style={styles.checkBadge}>
                  <Ionicons name="checkmark" size={9} color="#0e0e11" />
                </View>
              )}
              <View style={[styles.themePreview, { backgroundColor: a.swatches[0] }]}>
                <View style={[styles.themePreviewBar, { backgroundColor: a.swatches[1] }]} />
                <View style={[styles.themePreviewDot, { backgroundColor: a.swatches[2] }]} />
              </View>
              <Text style={styles.themeName} numberOfLines={1}>{a.name}</Text>
              <Text style={styles.themeHint} numberOfLines={1}>{a.hint}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

function AppearanceSection() {
  const t = useTheme();
  const { setAppearanceMode, setAccent, setMaterial, resetAppearance } = useThemeActions();
  const styles = useMemo(() => createStyles(t), [t]);

  const modes: { id: AppearanceMode; label: string; icon: keyof typeof Ionicons.glyphMap }[] = [
    { id: 'system', label: 'System', icon: 'phone-portrait-outline' },
    { id: 'light', label: 'Light', icon: 'sunny-outline' },
    { id: 'dark', label: 'Dark', icon: 'moon-outline' },
  ];

  return (
    <View style={{ marginTop: 22 }}>
      <Overline style={{ marginBottom: 8, paddingHorizontal: 2 }}>THE ROOM</Overline>
      <Surface radius={16} style={styles.group} contentStyle={styles.groupInner}>
        <Text style={styles.groupTitle}>Appearance</Text>
        <Text style={styles.groupSub}>Mode, atmosphere, accent and finish — everything is saved on this device.</Text>

        {/* mode segmented control */}
        <View style={styles.settingRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.rowTitle}>Interface appearance</Text>
            <Text style={styles.rowSub}>System follows your OS; light and dark pin one mode</Text>
          </View>
          <View style={styles.segment}>
            {modes.map((m) => {
              const active = t.appearanceMode === m.id;
              return (
                <Pressable
                  key={m.id}
                  onPress={() => setAppearanceMode(m.id)}
                  style={[styles.segmentItem, active && styles.segmentItemActive]}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: active }}
                >
                  <Ionicons name={m.icon} size={13} color={active ? t.accent : t.text2} />
                  <Text style={[styles.segmentText, active && { color: t.accent }]}>{m.label}</Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        <AtmosphereGrid mode="dark" />
        <AtmosphereGrid mode="light" />

        {/* accent swatches */}
        <View style={{ marginTop: 16 }}>
          <Text style={styles.rowTitle}>Accent color</Text>
          <Text style={styles.rowSub}>Active track, primary actions and the now-playing deck</Text>
          <View style={styles.accentRow}>
            {ALL_ACCENTS.map((c) => {
              const chosen = t.accent.toLowerCase() === c.toLowerCase();
              return (
                <Pressable
                  key={c}
                  onPress={() => setAccent(c)}
                  style={[styles.accentSwatch, chosen && styles.accentSwatchChosen]}
                  accessibilityRole="button"
                  accessibilityLabel={`Accent ${c}`}
                >
                  <LinearGradient
                    colors={[c, mix(c, '#000000', 0.38)]}
                    start={{ x: 0.2, y: 0 }}
                    end={{ x: 0.8, y: 1 }}
                    style={styles.accentSwatchInner}
                  >
                    {chosen && <Ionicons name="checkmark" size={14} color="#101014" />}
                  </LinearGradient>
                </Pressable>
              );
            })}
          </View>
        </View>

        {/* surface materials */}
        <View style={{ marginTop: 16 }}>
          <Text style={styles.rowTitle}>Surface material</Text>
          <Text style={styles.rowSub}>Finish used across panels and cards</Text>
          <View style={styles.materialGrid}>
            {SURFACE_MATERIALS.map((m) => {
              const chosen = t.material === m.id;
              return (
                <Pressable
                  key={m.id}
                  onPress={() => setMaterial(m.id)}
                  style={[styles.materialChoice, chosen && styles.materialChoiceChosen]}
                  accessibilityRole="button"
                  accessibilityState={{ selected: chosen }}
                >
                  {chosen && (
                    <View style={styles.checkBadge}>
                      <Ionicons name="checkmark" size={9} color="#0e0e11" />
                    </View>
                  )}
                  <MaterialThumb id={m.id} />
                  <Text style={styles.materialName}>{m.name}</Text>
                  <Text style={styles.materialDetail} numberOfLines={2}>{m.detail}</Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        {/* reset */}
        <View style={styles.settingsFoot}>
          <View style={{ flex: 1 }}>
            <Text style={styles.footTitle}>Restore defaults</Text>
            <Text style={styles.footSub}>Atmosphere, accent, material and appearance return to the shipped defaults.</Text>
          </View>
          <Pressable style={styles.footButton} onPress={resetAppearance} accessibilityRole="button">
            <Text style={styles.footButtonText}>Reset</Text>
          </Pressable>
        </View>
      </Surface>
    </View>
  );
}

/* ================= Sound & Playback + About/Credits ================= */

function SoundSection() {
  const t = useTheme();
  const styles = useMemo(() => createStyles(t), [t]);
  const player = usePlayer();
  const speedSteps = [0.5, 0.75, 1, 1.25, 1.5, 2] as const;

  return (
    <View style={{ marginTop: 22 }}>
      <Overline style={{ marginBottom: 8, paddingHorizontal: 2 }}>
        LISTENING · SOUND & PLAYBACK
      </Overline>
      <EqPanel
        snapshot={player.eq}
        onSetBand={player.setEqBand}
        onApplyPreset={player.applyEqPreset}
        onSetEnabled={player.setEqEnabled}
        onReset={player.resetEq}
      />

      <Surface radius={16} style={[styles.group, { marginTop: 12 }]} contentStyle={styles.rowCardInner}>
        <Text style={styles.rowTitle}>Visualizer style</Text>
        <Text style={styles.rowSub}>Live audio canvas in the expanded Now Playing screen.</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 7, marginTop: 10 }}>
          {VISUALIZER_MODES.map((mode) => {
            const active = player.vizMode === mode;
            return (
              <Pressable
                key={mode}
                onPress={() => player.setVizMode(mode)}
                style={[
                  styles.chipPill,
                  active && { backgroundColor: t.accent, borderColor: t.accent },
                ]}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
              >
                <Ionicons
                  name="pulse-outline"
                  size={13}
                  color={active ? '#101014' : t.accent}
                />
                <Text
                  style={[
                    styles.chipPillText,
                    active && { color: '#101014', fontFamily: t.fonts.uiBold },
                  ]}
                >
                  {mode}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <View style={[styles.hairlineDivider, { marginVertical: 14 }]} />

        <Text style={styles.rowTitle}>Playback speed</Text>
        <Text style={styles.rowSub}>Pitch-preserved tempo across local and catalog recordings.</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 7, marginTop: 10 }}>
          {speedSteps.map((val) => {
            const active = Math.abs(player.speed - val) < 0.01;
            return (
              <Pressable
                key={val}
                onPress={() => player.setSpeedValue(val)}
                style={[
                  styles.chipPill,
                  active && { backgroundColor: t.accent, borderColor: t.accent },
                ]}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
              >
                <Text
                  style={[
                    styles.chipPillText,
                    active && { color: '#101014', fontFamily: t.fonts.uiBold },
                  ]}
                >
                  {val}×
                </Text>
              </Pressable>
            );
          })}
        </View>
      </Surface>
    </View>
  );
}

function AboutSection() {
  const t = useTheme();
  const styles = useMemo(() => createStyles(t), [t]);
  const [updateResult, setUpdateResult] = useState<MobileUpdateCheckResult | null>(
    () => getLastMobileUpdateCheck(),
  );
  const [checkingUpdate, setCheckingUpdate] = useState(false);
  const [updateFeedback, setUpdateFeedback] = useState<string | null>(null);

  const openUrl = useCallback((url: string) => {
    Linking.openURL(url).catch(() => {});
  }, []);

  const handleCheckUpdate = useCallback(async () => {
    setCheckingUpdate(true);
    setUpdateFeedback(null);
    try {
      const res = await checkForMobileUpdates();
      setUpdateResult(res);
      if (res.hasUpdate) {
        setUpdateFeedback(`Update ${res.tagName} is available! Tap Download Update below.`);
      } else {
        setUpdateFeedback(`You are on the latest version (v${APP_VERSION}).`);
      }
    } catch {
      setUpdateFeedback('Could not check GitHub Releases right now.');
    } finally {
      setCheckingUpdate(false);
    }
  }, []);

  const updateDownloadUrl =
    updateResult?.androidApkUrl ?? updateResult?.releaseUrl ?? GITHUB_RELEASES_URL;

  return (
    <View style={{ marginTop: 22 }}>
      <Overline style={{ marginBottom: 8, paddingHorizontal: 2 }}>
        UPDATES, ABOUT & CREDITS
      </Overline>
      <Surface radius={16} style={styles.group} contentStyle={styles.rowCardInner}>
        {/* App Version & Check for Updates box */}
        <View style={styles.updateBox}>
          <View style={styles.updateHeaderRow}>
            <View style={{ flex: 1, minWidth: 0 }}>
              <View style={styles.updateBadgeRow}>
                <View style={styles.versionPill}>
                  <Text style={styles.versionPillText}>v{APP_VERSION}</Text>
                </View>
                <View
                  style={[
                    styles.statusPill,
                    updateResult?.hasUpdate
                      ? { backgroundColor: t.accentSoft20, borderColor: t.accent }
                      : { backgroundColor: withAlpha('#22c55e', 0.14), borderColor: withAlpha('#22c55e', 0.35) },
                  ]}
                >
                  <Ionicons
                    name={updateResult?.hasUpdate ? 'sparkles' : 'checkmark-circle'}
                    size={11}
                    color={updateResult?.hasUpdate ? t.accent : '#22c55e'}
                  />
                  <Text
                    style={[
                      styles.statusPillText,
                      { color: updateResult?.hasUpdate ? t.accent : '#22c55e' },
                    ]}
                  >
                    {updateResult?.hasUpdate
                      ? `Update ${updateResult.tagName}`
                      : 'Production release'}
                  </Text>
                </View>
              </View>
              <Text style={styles.rowTitle}>IslamicLib Player for Android</Text>
              <Text style={[styles.rowSub, { marginTop: 2 }]}>
                {updateResult?.hasUpdate
                  ? `Installed v${APP_VERSION} · Latest ${updateResult.tagName} ready to install`
                  : updateFeedback ?? 'Checks GitHub Releases for newer Android APK builds.'}
              </Text>
            </View>
          </View>

          <View style={styles.updateActionRow}>
            <Pressable
              onPress={handleCheckUpdate}
              disabled={checkingUpdate}
              style={[
                styles.updateBtnPrimary,
                updateResult?.hasUpdate && styles.updateBtnOutline,
                checkingUpdate && { opacity: 0.65 },
              ]}
              accessibilityRole="button"
              accessibilityLabel="Check for updates"
            >
              {checkingUpdate ? (
                <ActivityIndicator size="small" color={updateResult?.hasUpdate ? t.accent : '#ffffff'} />
              ) : (
                <Ionicons
                  name="refresh"
                  size={14}
                  color={updateResult?.hasUpdate ? t.text : '#ffffff'}
                />
              )}
              <Text
                style={[
                  styles.updateBtnPrimaryText,
                  updateResult?.hasUpdate && { color: t.text },
                ]}
              >
                {checkingUpdate ? 'Checking…' : 'Check for updates'}
              </Text>
            </Pressable>

            {updateResult?.hasUpdate ? (
              <Pressable
                onPress={() => openUrl(updateDownloadUrl)}
                style={styles.updateBtnPrimary}
                accessibilityRole="link"
                accessibilityLabel={`Download ${updateResult.tagName} APK`}
              >
                <Ionicons name="download-outline" size={14} color={'#ffffff'} />
                <Text style={styles.updateBtnPrimaryText}>
                  Download {updateResult.tagName} APK
                </Text>
              </Pressable>
            ) : (
              <Pressable
                onPress={() => openUrl(updateResult?.releaseUrl ?? GITHUB_RELEASES_URL)}
                style={styles.updateBtnOutline}
                accessibilityRole="link"
                accessibilityLabel="View release notes on GitHub"
              >
                <Ionicons name="open-outline" size={13} color={t.text2} />
                <Text style={styles.updateBtnOutlineText}>Releases</Text>
              </Pressable>
            )}
          </View>

          {updateResult?.hasUpdate && updateResult.notes ? (
            <View style={styles.updateNotesBox}>
              <Text style={styles.updateNotesTitle}>What&apos;s new in {updateResult.tagName}</Text>
              <Text style={styles.updateNotesText} numberOfLines={5}>
                {updateResult.notes}
              </Text>
            </View>
          ) : null}
        </View>

        <View style={[styles.hairlineDivider, { marginVertical: 14 }]} />

        <Text style={styles.rowTitle}>About IslamicLib</Text>
        <Text style={[styles.rowSub, { marginTop: 4, lineHeight: 18 }]}>
          IslamicLib brings the full website catalog, Qur&apos;an reader, worship tools and your local nasheed collection together across Android, desktop and the web.
        </Text>

        <View style={styles.creditBox}>
          <Text style={styles.creditOverline}>BUILT BY</Text>
          <View style={styles.creditIdentity}>
            <LinearGradient
              colors={[t.accent, mix(t.accent, '#5b21b6', 0.45)]}
              style={styles.creditAvatar}
            >
              <Text style={styles.creditAvatarText}>MS</Text>
            </LinearGradient>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={styles.creditName}>Mohammad Shariq</Text>
              <Pressable onPress={() => openUrl('https://shariqmohammad.vercel.app')}>
                <Text style={[styles.creditSite, { color: t.accent }]} numberOfLines={1}>
                  https://shariqmohammad.vercel.app
                </Text>
              </Pressable>
            </View>
          </View>

          <View style={styles.creditLinks}>
            <Pressable
              onPress={() => openUrl('https://shariqmohammad.vercel.app')}
              style={styles.chipPill}
              accessibilityRole="link"
              accessibilityLabel="Mohammad Shariq website"
            >
              <Ionicons name="globe-outline" size={13} color={t.accent} />
              <Text style={styles.chipPillText}>shariqmohammad.vercel.app</Text>
              <Ionicons name="open-outline" size={12} color={t.text3} />
            </Pressable>

            <Pressable
              onPress={() => openUrl('https://github.com/ShariqYT')}
              style={styles.chipPill}
              accessibilityRole="link"
              accessibilityLabel="GitHub ShariqYT"
            >
              <Ionicons name="logo-github" size={13} color={t.accent} />
              <Text style={styles.chipPillText}>github.com/ShariqYT</Text>
              <Ionicons name="open-outline" size={12} color={t.text3} />
            </Pressable>

            <Pressable
              onPress={() => openUrl('https://www.linkedin.com/in/mohd-shariq-sheikh/')}
              style={styles.chipPill}
              accessibilityRole="link"
              accessibilityLabel="LinkedIn Mohammad Shariq"
            >
              <Ionicons name="logo-linkedin" size={13} color={t.accent} />
              <Text style={styles.chipPillText}>mohd-shariq-sheikh</Text>
              <Ionicons name="open-outline" size={12} color={t.text3} />
            </Pressable>
          </View>
        </View>
      </Surface>
    </View>
  );
}

/* ================= Sign-in (signed-out) ================= */

function SignInForm() {
  const t = useTheme();
  const styles = useMemo(() => createStyles(t), [t]);
  const session = useSession();
  const [reportVisible, setReportVisible] = useState(false);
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
    <ScrollView contentContainerStyle={styles.signinContent} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
      <Surface radius={20} style={styles.authCard} contentStyle={styles.authCardInner}>
        <View style={styles.heroMark}>
          <View style={styles.heroGlow} />
          <View style={styles.heroCore}>
            <Ionicons name="moon" size={26} color={t.accent} />
          </View>
        </View>
        <Text style={styles.heroTitle}>Your account</Text>
        <Text style={styles.heroSub}>
          One account for the website, the desktop app and this player — sync your favorites and stream the full catalog.
        </Text>

        <View style={styles.field}>
          <Text style={styles.fieldLabel}>EMAIL</Text>
          <TextInput
            style={styles.input}
            value={email}
            onChangeText={setEmail}
            placeholder="you@example.com"
            placeholderTextColor={t.text3}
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
              placeholderTextColor={t.text3}
              secureTextEntry={!showPassword}
              autoCapitalize="none"
              returnKeyType="go"
              onSubmitEditing={submit}
            />
            <Pressable onPress={() => setShowPassword((v) => !v)} style={styles.eye} hitSlop={10} accessibilityLabel={showPassword ? 'Hide password' : 'Show password'}>
              <Ionicons name={showPassword ? 'eye-off' : 'eye'} size={19} color={t.text2} />
            </Pressable>
          </View>
        </View>

        {error && <Text style={styles.errorText}>{error}</Text>}

        <PrimaryButton
          label={busy ? 'Signing in…' : 'Sign in'}
          onPress={submit}
          disabled={busy}
          icon={busy ? undefined : 'log-in-outline'}
          style={{ marginTop: 6, alignSelf: 'stretch' }}
        />
        <Text style={styles.finePrint}>
          New here? Create your account on the IslamicLib website — the email must be verified before signing in here.
        </Text>
      </Surface>

      <Overline style={{ marginTop: 22, marginBottom: 8, paddingHorizontal: 2 }}>ACCOUNT</Overline>
      <Surface radius={16} style={styles.group} contentStyle={styles.rowCardInner}>
        <Pressable style={styles.rowCard} onPress={() => setReportVisible(true)} accessibilityRole="button">
          <View style={styles.rowIconWrap}>
            <Ionicons name="bug-outline" size={17} color={t.accent} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.rowTitle}>Report a problem</Text>
            <Text style={styles.rowSub}>UI bugs, errors, crashes and suggestions — no account needed.</Text>
          </View>
          <Ionicons name="chevron-forward" size={17} color={t.text3} />
        </Pressable>
      </Surface>

      <SoundSection />
      <AppearanceSection />
      <AboutSection />
      <ReportDialog visible={reportVisible} onClose={() => setReportVisible(false)} page="/settings" />
      <View style={{ height: 30 }} />
    </ScrollView>
  );
}

/* ================= Signed-in panel ================= */

function SignedInPanel() {
  const t = useTheme();
  const styles = useMemo(() => createStyles(t), [t]);
  const session = useSession();
  const profile = session.profile;
  const [digest, setDigest] = useState<boolean | null>(null);
  const [reportVisible, setReportVisible] = useState(false);
  const [unread, setUnread] = useState<number>(-1);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [passwordMsg, setPasswordMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    getEmailPreferences().then(setDigest).catch(() => setDigest(null));
    unreadNotificationCount().then(setUnread).catch(() => setUnread(-1));
  }, []);

  const displayName = profile?.name?.trim() || profile?.email?.split('@')[0] || 'Signed in';
  const roleLabel = (profile?.role ?? 'USER')
    .split('_')
    .map((w) => w.charAt(0) + w.slice(1).toLowerCase())
    .join(' ');
  const plan = profile?.role && profile.role !== 'USER' ? 'Premium' : 'Free';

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
      {/* profile identity */}
      <Surface radius={16} style={styles.profileCard} contentStyle={styles.profileCardInner}>
        <View style={styles.profileAvatar}>
          <Text style={styles.profileInitial}>{displayName.charAt(0).toUpperCase()}</Text>
        </View>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={styles.profileTitle} numberOfLines={1}>{displayName}</Text>
          {profile?.email ? <Text style={styles.profileEmail} numberOfLines={1}>{profile.email}</Text> : null}
          <View style={styles.planRow}>
            <View style={styles.planPill}>
              <Text style={styles.planPillText}>{plan.toUpperCase()}</Text>
            </View>
            <Text style={styles.planRole}>{roleLabel}</Text>
          </View>
        </View>
      </Surface>

      {unread > 0 && (
        <Pressable
          style={({ pressed }) => [styles.noticeCard, pressed && { opacity: 0.9 }]}
          onPress={() => markAllNotificationsRead().then(() => setUnread(0)).catch(() => {})}
        >
          <Ionicons name="notifications" size={17} color={t.accent} />
          <Text style={styles.noticeText}>{unread} unread notification{unread === 1 ? '' : 's'} — tap to mark all read</Text>
        </Pressable>
      )}

      <Overline style={{ marginTop: 22, marginBottom: 8, paddingHorizontal: 2 }}>PREFERENCES</Overline>
      <Surface radius={16} style={styles.group} contentStyle={styles.rowCardInner}>
        <View style={styles.rowCard}>
          <View style={{ flex: 1 }}>
            <Text style={styles.rowTitle}>Weekly digest email</Text>
            <Text style={styles.rowSub}>New recordings and features, once a week.</Text>
          </View>
          <Switch
            value={digest ?? false}
            disabled={digest === null}
            onValueChange={toggleDigest}
            trackColor={{ false: t.surface3, true: t.accentSoft20 }}
            thumbColor={digest ? t.accent : t.text3}
            ios_backgroundColor={t.surface3}
          />
        </View>
      </Surface>

      <Overline style={{ marginTop: 22, marginBottom: 8, paddingHorizontal: 2 }}>CHANGE PASSWORD</Overline>
      <Surface radius={16} style={styles.group} contentStyle={styles.rowCardInner}>
        <TextInput
          style={styles.input}
          value={currentPassword}
          onChangeText={setCurrentPassword}
          placeholder="Current password"
          placeholderTextColor={t.text3}
          secureTextEntry
          autoCapitalize="none"
        />
        <TextInput
          style={[styles.input, { marginTop: 10 }]}
          value={newPassword}
          onChangeText={setNewPassword}
          placeholder="New password (8+ characters)"
          placeholderTextColor={t.text3}
          secureTextEntry
          autoCapitalize="none"
        />
        {passwordMsg && <Text style={styles.infoText}>{passwordMsg}</Text>}
        <Pressable style={styles.outlineButton} onPress={submitPassword} disabled={busy} accessibilityRole="button">
          {busy ? <ActivityIndicator color={t.accent} /> : <Text style={styles.outlineButtonText}>Update password</Text>}
        </Pressable>
      </Surface>

      <Overline style={{ marginTop: 22, marginBottom: 8, paddingHorizontal: 2 }}>ACCOUNT</Overline>
      <Surface radius={16} style={styles.group} contentStyle={styles.rowCardInner}>
        <Pressable style={styles.rowCard} onPress={() => setReportVisible(true)} accessibilityRole="button">
          <View style={styles.rowIconWrap}>
            <Ionicons name="bug-outline" size={17} color={t.accent} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.rowTitle}>Report a problem</Text>
            <Text style={styles.rowSub}>UI bugs, errors, crashes and suggestions — sent with diagnostics attached.</Text>
          </View>
          <Ionicons name="chevron-forward" size={17} color={t.text3} />
        </Pressable>
      </Surface>

      <SoundSection />
      <AppearanceSection />
      <AboutSection />

      <Pressable style={styles.signOutButton} onPress={session.signOut} accessibilityRole="button">
        <Ionicons name="log-out-outline" size={17} color={t.danger} />
        <Text style={styles.signOutText}>Sign out</Text>
      </Pressable>

      <ReportDialog visible={reportVisible} onClose={() => setReportVisible(false)} page="/settings" />
      <View style={{ height: 30 }} />
    </ScrollView>
  );
}

export function SettingsScreen() {
  const t = useTheme();
  const session = useSession();
  const styles = useMemo(() => createStyles(t), [t]);
  return (
    <SafeAreaView style={styles.root} edges={['top']}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <SectionHeader overline="SETTINGS" title="Settings" />
        {session.status === 'loading' ? (
          <ActivityIndicator color={t.accent} style={{ marginTop: 60 }} />
        ) : session.signedIn ? (
          <SignedInPanel />
        ) : (
          <SignInForm />
        )}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

/* ================= styles ================= */

const createGridStyles = (t: ReturnType<typeof useTheme>) =>
  StyleSheet.create({
    gridHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'baseline',
      marginBottom: 8,
    },
    grid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 8,
    },
    themeChoice: {
      width: '31.4%',
      borderRadius: 14,
      padding: 6,
      borderWidth: 1,
      borderColor: t.line,
      backgroundColor: withAlpha(t.text, 0.03),
    },
    themeChoiceChosen: {
      borderColor: t.accent,
      backgroundColor: t.accentSoft12,
      shadowColor: t.accent,
      shadowOpacity: 0.3,
      shadowRadius: 10,
      elevation: 3,
    },
    themePreview: {
      height: 48,
      borderRadius: 9,
      overflow: 'hidden',
      justifyContent: 'flex-end',
      padding: 6,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: 'rgba(255,255,255,0.08)',
    },
    themePreviewBar: {
      height: 8,
      borderRadius: 4,
      marginBottom: 4,
      opacity: 0.9,
    },
    themePreviewDot: {
      width: 12,
      height: 12,
      borderRadius: 6,
    },
    checkBadge: {
      position: 'absolute',
      top: 3,
      right: 3,
      zIndex: 2,
      width: 16,
      height: 16,
      borderRadius: 8,
      backgroundColor: t.accent,
      alignItems: 'center',
      justifyContent: 'center',
    },
    themeName: {
      color: t.text,
      fontSize: 11,
      fontFamily: t.fonts.uiSemiBold,
      marginTop: 6,
    },
    themeHint: {
      color: t.text3,
      fontSize: 8,
      marginTop: 1,
    },
  });

const createStyles = (t: ReturnType<typeof useTheme>) =>
  StyleSheet.create({
    root: { flex: 1, backgroundColor: 'transparent' },
    checkBadge: {
      position: 'absolute',
      top: 3,
      right: 3,
      zIndex: 2,
      width: 17,
      height: 17,
      borderRadius: 8.5,
      backgroundColor: t.accent,
      alignItems: 'center',
      justifyContent: 'center',
    },
    signinContent: { paddingHorizontal: 16, paddingTop: 4, paddingBottom: 30 },
    authCard: { alignSelf: 'stretch' },
    authCardInner: { padding: 22, alignItems: 'center' },
    heroMark: {
      width: 74,
      height: 74,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: 14,
      marginTop: 4,
    },
    heroGlow: {
      ...StyleSheet.absoluteFill,
      borderRadius: 37,
      backgroundColor: t.accentSoft20,
      opacity: 0.7,
      transform: [{ scale: 1.35 }],
    },
    heroCore: {
      width: 64,
      height: 64,
      borderRadius: 32,
      borderWidth: 1,
      borderColor: withAlpha(t.accent, 0.4),
      backgroundColor: t.accentSoft12,
      alignItems: 'center',
      justifyContent: 'center',
    },
    heroTitle: {
      color: t.text,
      fontSize: 20,
      fontFamily: t.fonts.uiBold,
      letterSpacing: -0.4,
    },
    heroSub: {
      color: t.text2,
      fontSize: 12.5,
      lineHeight: 18.5,
      textAlign: 'center',
      marginTop: 6,
      marginBottom: 18,
      maxWidth: 300,
    },
    field: { alignSelf: 'stretch', marginBottom: 13 },
    fieldLabel: {
      color: t.text3,
      fontSize: 9,
      fontFamily: t.fonts.uiBold,
      letterSpacing: 1.6,
      marginBottom: 6,
    },
    input: {
      height: 46,
      borderRadius: 12,
      backgroundColor: withAlpha(t.text, 0.05),
      borderWidth: 1,
      borderColor: t.line,
      color: t.text,
      fontSize: 14,
      fontFamily: t.fonts.ui,
      paddingHorizontal: 14,
    },
    passwordRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    eye: { width: 40, height: 46, alignItems: 'center', justifyContent: 'center' },
    errorText: { color: t.danger, fontSize: 12, marginTop: 2, marginBottom: 4, alignSelf: 'stretch' },
    finePrint: {
      color: t.text3,
      fontSize: 10.5,
      lineHeight: 16,
      textAlign: 'center',
      marginTop: 14,
      maxWidth: 280,
    },
    signedInContent: { paddingHorizontal: 16, paddingTop: 4, paddingBottom: 30 },
    profileCard: { alignSelf: 'stretch' },
    profileCardInner: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 14,
      padding: 16,
    },
    profileAvatar: {
      width: 54,
      height: 54,
      borderRadius: 27,
      backgroundColor: t.accent,
      alignItems: 'center',
      justifyContent: 'center',
    },
    profileInitial: {
      color: '#101014',
      fontSize: 22,
      fontFamily: t.fonts.uiBold,
    },
    profileTitle: {
      color: t.text,
      fontSize: 16,
      fontFamily: t.fonts.uiSemiBold,
      letterSpacing: -0.2,
    },
    profileEmail: {
      color: t.text2,
      fontSize: 12,
      fontFamily: t.fonts.ui,
      marginTop: 2,
    },
    planRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      marginTop: 9,
    },
    planPill: {
      paddingHorizontal: 9,
      height: 18,
      borderRadius: 9,
      backgroundColor: withAlpha(t.accent, 0.16),
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: withAlpha(t.accent, 0.45),
      alignItems: 'center',
      justifyContent: 'center',
    },
    planPillText: {
      color: t.accent,
      fontSize: 8.5,
      fontFamily: t.fonts.uiBold,
      letterSpacing: 1.2,
    },
    planRole: {
      color: t.text3,
      fontSize: 10.5,
      fontFamily: t.fonts.uiMedium,
    },
    rowIconWrap: {
      width: 36,
      height: 36,
      borderRadius: 11,
      backgroundColor: t.accentSoft12,
      alignItems: 'center',
      justifyContent: 'center',
    },
    profileSub: { color: t.text2, fontSize: 11.5, lineHeight: 17, marginTop: 3 },
    noticeCard: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      marginTop: 12,
      backgroundColor: t.accentSoft12,
      borderWidth: 1,
      borderColor: withAlpha(t.accent, 0.35),
      borderRadius: 12,
      paddingHorizontal: 13,
      paddingVertical: 11,
    },
    noticeText: { flex: 1, color: t.accent, fontSize: 12, lineHeight: 17 },
    rowCardInner: { padding: 15 },
    rowCard: { flexDirection: 'row', alignItems: 'center', gap: 12 },
    rowTitle: {
      color: t.text,
      fontSize: 13.5,
      fontFamily: t.fonts.uiSemiBold,
      letterSpacing: -0.1,
    },
    rowSub: { color: t.text2, fontSize: 11.5, marginTop: 2 },
    infoText: { color: t.text2, fontSize: 12, marginTop: 10 },
    outlineButton: {
      height: 44,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: withAlpha(t.accent, 0.5),
      backgroundColor: t.accentSoft12,
      alignItems: 'center',
      justifyContent: 'center',
      marginTop: 12,
    },
    outlineButtonText: { color: t.accent, fontFamily: t.fonts.uiSemiBold, fontSize: 13 },
    signOutButton: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
      marginTop: 22,
      height: 46,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: withAlpha(t.danger, 0.4),
    },
    signOutText: { color: t.danger, fontFamily: t.fonts.uiSemiBold, fontSize: 13 },
    /* appearance group */
    group: { alignSelf: 'stretch' },
    groupInner: { padding: 18 },
    groupTitle: {
      color: t.text,
      fontSize: 16,
      fontFamily: t.fonts.uiBold,
      letterSpacing: -0.3,
    },
    groupSub: {
      color: t.text2,
      fontSize: 11.5,
      lineHeight: 17,
      marginTop: 3,
      marginBottom: 6,
    },
    settingRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      paddingTop: 12,
      paddingBottom: 4,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: t.line,
      marginTop: 10,
    },
    segment: {
      flexDirection: 'row',
      backgroundColor: withAlpha(t.text, 0.05),
      borderRadius: 10,
      borderWidth: 1,
      borderColor: t.line,
      padding: 3,
      gap: 2,
    },
    segmentItem: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      height: 30,
      paddingHorizontal: 10,
      borderRadius: 8,
      borderWidth: 1,
      borderColor: 'transparent',
    },
    segmentItemActive: {
      backgroundColor: t.accentSoft12,
      borderColor: withAlpha(t.accent, 0.38),
    },
    segmentText: {
      color: t.text2,
      fontSize: 11,
      fontFamily: t.fonts.uiSemiBold,
    },
    accentRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 10,
      marginTop: 10,
    },
    accentSwatch: {
      width: 34,
      height: 34,
      borderRadius: 17,
      borderWidth: 2,
      borderColor: 'transparent',
      padding: 2,
    },
    accentSwatchChosen: {
      borderColor: t.accent,
      shadowColor: t.accent,
      shadowOpacity: 0.35,
      shadowRadius: 6,
      elevation: 2,
    },
    accentSwatchInner: {
      flex: 1,
      borderRadius: 13,
      alignItems: 'center',
      justifyContent: 'center',
    },
    materialGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 8,
      marginTop: 10,
    },
    materialChoice: {
      width: '31.4%',
      borderRadius: 12,
      padding: 6,
      borderWidth: 1,
      borderColor: t.line,
      backgroundColor: withAlpha(t.text, 0.03),
    },
    materialChoiceChosen: {
      borderColor: t.accent,
      backgroundColor: t.accentSoft12,
      shadowColor: t.accent,
      shadowOpacity: 0.3,
      shadowRadius: 8,
      elevation: 3,
    },
    materialName: {
      color: t.text,
      fontSize: 10.5,
      fontFamily: t.fonts.uiSemiBold,
      marginTop: 6,
    },
    materialDetail: {
      color: t.text3,
      fontSize: 8,
      lineHeight: 11,
      marginTop: 1,
      minHeight: 22,
    },
    settingsFoot: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      marginTop: 16,
      padding: 14,
      borderRadius: 14,
      borderWidth: 1,
      borderStyle: 'dashed',
      borderColor: t.lineStrong,
      backgroundColor: withAlpha(t.text, 0.03),
    },
    footTitle: {
      color: t.text,
      fontSize: 12,
      fontFamily: t.fonts.uiSemiBold,
    },
    footSub: {
      color: t.text3,
      fontSize: 10.5,
      lineHeight: 15,
      marginTop: 2,
    },
    footButton: {
      height: 34,
      paddingHorizontal: 16,
      borderRadius: 9,
      borderWidth: 1,
      borderColor: t.lineStrong,
      alignItems: 'center',
      justifyContent: 'center',
    },
    footButtonText: { color: t.text2, fontSize: 12, fontFamily: t.fonts.uiSemiBold },
    chipPill: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      height: 30,
      paddingHorizontal: 12,
      borderRadius: 99,
      borderWidth: 1,
      borderColor: t.line,
      backgroundColor: withAlpha(t.text, 0.04),
    },
    chipPillText: {
      color: t.text2,
      fontSize: 11.5,
      fontFamily: t.fonts.uiMedium,
    },
    hairlineDivider: {
      height: StyleSheet.hairlineWidth,
      backgroundColor: t.line,
    },
    updateBox: {
      padding: 12,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: t.line,
      backgroundColor: withAlpha(t.text, 0.03),
      gap: 10,
    },
    updateHeaderRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
    },
    updateBadgeRow: {
      flexDirection: 'row',
      alignItems: 'center',
      flexWrap: 'wrap',
      gap: 6,
      marginBottom: 4,
    },
    versionPill: {
      paddingHorizontal: 8,
      paddingVertical: 2,
      borderRadius: 99,
      borderWidth: 1,
      borderColor: t.lineStrong,
      backgroundColor: withAlpha(t.text, 0.06),
    },
    versionPillText: {
      color: t.text,
      fontSize: 10.5,
      fontFamily: t.fonts.uiBold,
    },
    statusPill: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      paddingHorizontal: 8,
      paddingVertical: 2,
      borderRadius: 99,
      borderWidth: 1,
    },
    statusPillText: {
      fontSize: 10.5,
      fontFamily: t.fonts.uiSemiBold,
    },
    updateActionRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 8,
      marginTop: 2,
    },
    updateBtnPrimary: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      height: 34,
      paddingHorizontal: 14,
      borderRadius: 10,
      backgroundColor: t.accent,
    },
    updateBtnPrimaryText: {
      color: '#ffffff',
      fontSize: 12,
      fontFamily: t.fonts.uiSemiBold,
    },
    updateBtnOutline: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      height: 34,
      paddingHorizontal: 13,
      borderRadius: 10,
      borderWidth: 1,
      borderColor: t.lineStrong,
      backgroundColor: withAlpha(t.text, 0.04),
    },
    updateBtnOutlineText: {
      color: t.text2,
      fontSize: 12,
      fontFamily: t.fonts.uiMedium,
    },
    updateNotesBox: {
      marginTop: 2,
      paddingTop: 8,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: t.line,
      gap: 3,
    },
    updateNotesTitle: {
      color: t.text,
      fontSize: 11,
      fontFamily: t.fonts.uiSemiBold,
    },
    updateNotesText: {
      color: t.text2,
      fontSize: 11,
      lineHeight: 16,
    },
    creditBox: {
      marginTop: 14,
      padding: 12,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: t.line,
      backgroundColor: withAlpha(t.accent, 0.06),
      gap: 10,
    },
    creditOverline: {
      color: t.text3,
      fontSize: 9,
      fontFamily: t.fonts.uiBold,
      letterSpacing: 1.6,
    },
    creditIdentity: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
    },
    creditAvatar: {
      width: 44,
      height: 44,
      borderRadius: 22,
      alignItems: 'center',
      justifyContent: 'center',
    },
    creditAvatarText: {
      color: '#ffffff',
      fontSize: 15,
      fontFamily: t.fonts.uiBold,
      letterSpacing: 0.6,
    },
    creditName: {
      color: t.text,
      fontSize: 14,
      fontFamily: t.fonts.uiBold,
    },
    creditSite: {
      fontSize: 11.5,
      fontFamily: t.fonts.uiMedium,
      marginTop: 2,
    },
    creditLinks: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 7,
      marginTop: 2,
    },
  });
