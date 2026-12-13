/**
 * Screens 12, 13, 14, 15 of the IslamicLib Player UI Showcase:
 *  - Screen 12: Settings main menu (Profile card + categorized settings list + sub-screens)
 *  - Screen 13: Appearance / Theme Selection (Dark | Light | Auto + 3-col theme cards + Power Mode)
 *  - Screen 14: Surface Material (Live preview card + Default / Glass / Elevated / Outline radio list)
 *  - Screen 15: Accent Color (Live preview card + 4x2 circular swatches + Custom #HEX input)
 *  - Plus: Downloads & Storage with instant search, Audio & Playback, and About & Updates with
 *    authoritative GitHub Releases API check and formatted Markdown release notes.
 */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as FileSystem from 'expo-file-system/legacy';
import { File } from 'expo-file-system';
import * as IntentLauncher from 'expo-intent-launcher';
import { isTrustedApkMetadata } from '../updateAsset';
import {
  ActivityIndicator,
  Alert,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { LinearGradient } from 'expo-linear-gradient';
import { useTheme, useThemeActions } from '../theme/ThemeContext';
import {
  ATMOSPHERES,
  SURFACE_MATERIALS,
  type SurfaceMaterial,
  type ThemeId,
  withAlpha,
} from '../theme/tokens';
import {
  formatBytes,
  loadDownloadedTracks,
  onDownloadsChanged,
  removeDownload,
} from '../downloads';
import { usePlayer, type PlayerTrack } from '../player/PlayerContext';
import { useSession } from '../auth/SessionContext';
import { Artwork } from '../components/Artwork';
import { AccountSettings } from '../components/AccountSettings';
import {
  APP_VERSION,
  checkForMobileUpdates,
  type MobileUpdateCheckResult,
} from '../updater';

export type SettingsSubScreen =
  | 'main'
  | 'account'
  | 'appearance'
  | 'material'
  | 'accent'
  | 'audio'
  | 'downloads'
  | 'about';

interface Props {
  initialSubScreen?: SettingsSubScreen;
  onClose?: () => void;
  onStartOnboarding?: () => void;
  onStartTour?: () => void;
  onOpenReport?: () => void;
  /** Opens the sign-in flow (onboarding carries the inline login). */
  onSignIn?: () => void;
  onSignOut?: () => void;
}

const ACCENT_SWATCHES = [
  { id: 'purple', name: 'Purple', hex: '#a855f7' },
  { id: 'gold', name: 'Gold', hex: '#d4ad78' },
  { id: 'green', name: 'Green', hex: '#22c55e' },
  { id: 'blue', name: 'Blue', hex: '#6366f1' },
  { id: 'red', name: 'Red', hex: '#ef4444' },
  { id: 'pink', name: 'Pink', hex: '#ec4899' },
  { id: 'orange', name: 'Orange', hex: '#f97316' },
  { id: 'teal', name: 'Teal', hex: '#14b8a6' },
] as const;

/**
 * Clean Markdown release notes renderer (no raw ## or ** markers).
 */
function FormattedReleaseNotes({
  markdown,
  theme,
}: {
  markdown: string;
  theme: ReturnType<typeof useTheme>;
}) {
  const splitRow = (line: string) =>
    line.replace(/^\||\|$/g, "").split("|").map((cell) => cell.trim());

  // Group the markdown into blocks. A GFM table is a run of `| ... |` lines
  // where the second line is the `|---|---|` separator; the previous version had
  // no table support, so the release notes' installers table was dumped on screen
  // as raw pipes ("| Platform | File | Link |") instead of a readable grid.
  const blocks = useMemo(() => {
    const raw = markdown
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter((l) => l.length > 0 && !/^---+$/.test(l));

    const result: { kind: "line" | "table"; lines?: string[]; rows?: string[][] }[] = [];
    for (let i = 0; i < raw.length; i += 1) {
      const line = raw[i];
      const isRow = /^\|.*\|$/.test(line);
      const nextIsSeparator = i + 1 < raw.length && /^\|[\s:-]*\|[\s:|-]*$/.test(raw[i + 1]);
      if (isRow && nextIsSeparator) {
        const rows: string[][] = [splitRow(line)];
        i += 2; // skip the header row and the separator
        while (i < raw.length && /^\|.*\|$/.test(raw[i])) {
          rows.push(splitRow(raw[i]));
          i += 1;
        }
        i -= 1;
        result.push({ kind: "table", rows });
      } else {
        result.push({ kind: "line", lines: [line] });
      }
    }
    return result;
  }, [markdown]);

  const stripInline = (text: string) =>
    text
      .replace(/\*\*([^*]+)\*\*/g, '$1')
      .replace(/`([^`]+)`/g, '$1')
      .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1');


  const renderRow = (cells: string[], key: string, isHeader: boolean) => (
    <View
      key={key}
      style={{
        flexDirection: "row",
        gap: 6,
        paddingVertical: 4,
        borderBottomWidth: StyleSheet.hairlineWidth,
        borderBottomColor: theme.line,
      }}
    >
      {cells.map((cell, cellIdx) => (
        <Text
          key={cellIdx}
          style={{
            flex: cellIdx === 0 ? 0.9 : 1.4,
            color: isHeader ? theme.text : theme.text2,
            fontSize: 11,
            fontFamily: isHeader ? theme.fonts.uiBold : theme.fonts.ui,
            lineHeight: 15,
          }}
        >
          {stripInline(cell)}
        </Text>
      ))}
    </View>
  );

  return (
    <View style={{ gap: 6, marginTop: 8 }}>
      {blocks.map((block, blockIdx) => {
        if (block.kind === "table" && block.rows) {
          const [header, ...body] = block.rows;
          return (
            <View
              key={`table-${blockIdx}`}
              style={{
                marginTop: 4,
                borderRadius: 10,
                borderWidth: 1,
                borderColor: theme.line,
                paddingHorizontal: 8,
                backgroundColor: theme.surface,
              }}
            >
              {renderRow(header, "h", true)}
              {body.map((row, rowIdx) => renderRow(row, `r${rowIdx}`, false))}
            </View>
          );
        }
        const line = block.lines?.[0] ?? "";
        const idx = blockIdx;
        if (/^#{1,3}\s+/.test(line)) {
          const heading = stripInline(line.replace(/^#{1,3}\s+/, ''));
          return (
            <Text
              key={idx}
              style={{
                color: theme.accent,
                fontSize: 12,
                fontFamily: theme.fonts.uiBold,
                marginTop: idx === 0 ? 0 : 6,
                letterSpacing: 0.3,
              }}
            >
              {heading}
            </Text>
          );
        }
        if (/^[-*]\s+/.test(line)) {
          const bullet = stripInline(line.replace(/^[-*]\s+/, ''));
          return (
            <View key={idx} style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 7 }}>
              <View
                style={{
                  width: 5,
                  height: 5,
                  borderRadius: 2.5,
                  backgroundColor: theme.accent,
                  marginTop: 6,
                }}
              />
              <Text
                style={{
                  flex: 1,
                  color: theme.text2,
                  fontSize: 12,
                  fontFamily: theme.fonts.ui,
                  lineHeight: 17,
                }}
              >
                {bullet}
              </Text>
            </View>
          );
        }
        return (
          <Text
            key={idx}
            style={{
              color: theme.text2,
              fontSize: 12,
              fontFamily: theme.fonts.ui,
              lineHeight: 17,
            }}
          >
            {stripInline(line)}
          </Text>
        );
      })}
    </View>
  );
}

export function SettingsScreen({
  initialSubScreen = 'main',
  onClose,
  onStartOnboarding,
  onStartTour,
  onOpenReport,
  onSignIn,
  onSignOut,
}: Props) {
  const t = useTheme();
  const session = useSession();
  const signedIn = session.status === 'signedIn';
  const profileName = session.profile?.name || session.profile?.email || 'Listener';
  const role = session.profile?.role ?? null;
  const {
    powerMode,
    setTheme,
    setAccent,
    setMaterial,
    setAppearanceMode,
    setPowerMode,
  } = useThemeActions();
  const player = usePlayer();
  const styles = useMemo(() => createStyles(t), [t]);

  const [subScreen, setSubScreen] = useState<SettingsSubScreen>(initialSubScreen);
  const [hexDraft, setHexDraft] = useState((t.accent || '#a855f7').toUpperCase());
  const [downloadSearch, setDownloadSearch] = useState('');
  const [downloadedTracks, setDownloadedTracks] = useState<PlayerTrack[]>([]);

  // Updater state
  const [checkingUpdate, setCheckingUpdate] = useState(false);
  const [updateInfo, setUpdateInfo] = useState<MobileUpdateCheckResult | null>(null);
  const [updateDownload, setUpdateDownload] = useState<number | null>(null);
  const [updateVerifying, setUpdateVerifying] = useState(false);
  const updateTask = useRef<ReturnType<typeof FileSystem.createDownloadResumable> | null>(null);
  const updateCancelled = useRef(false);
  useEffect(() => () => {
    updateCancelled.current = true;
    void updateTask.current?.cancelAsync().catch(() => {});
  }, []);
  const downloadUpdate = async () => {
    if (!updateInfo || updateTask.current) return;
    const { androidApkUrl: url, androidApkDigest: digest, androidApkSize: size } = updateInfo;
    if (!isTrustedApkMetadata(url, digest, size)) {
      Alert.alert('Update unavailable', 'Verified APK details could not be loaded. Try checking for updates again or open the release page.', [{ text: 'Cancel', style: 'cancel' }, { text: 'Release page', onPress: () => { void Linking.openURL(updateInfo.releaseUrl).catch(() => {}); } }]); return;
    }
    if (!FileSystem.cacheDirectory) { Alert.alert('Update unavailable', 'App storage is unavailable.'); return; }
    const expectedSize = size!;
    const target = `${FileSystem.cacheDirectory}islamiclib-update-${Date.now()}-${Math.floor(Math.random() * 100000)}.apk`;
    updateCancelled.current = false;
    setUpdateDownload(0);
    const task = FileSystem.createDownloadResumable(url!, target, {}, ({ totalBytesWritten }) => {
      if (totalBytesWritten > expectedSize) {
        updateCancelled.current = true;
        void updateTask.current?.cancelAsync().catch(() => {});
        Alert.alert('Download stopped', 'The APK exceeded the expected release size.');
        return;
      }
      setUpdateDownload(Math.min(99, Math.floor(totalBytesWritten * 100 / expectedSize)));
    });
    updateTask.current = task;
    let handedOff = false;
    try {
      await FileSystem.deleteAsync(target, { idempotent: true });
      const result = await task.downloadAsync();
      if (updateCancelled.current) return;
      if (!result || result.status !== 200) throw new Error('Download failed.');
      setUpdateVerifying(true);
      const file = new File(target);
      if (file.size !== expectedSize || (await file.digest('SHA-256')).toLowerCase() !== digest!.slice(7).toLowerCase()) throw new Error('The APK did not match the release checksum.');
      if (updateCancelled.current) return;
      const contentUri = await FileSystem.getContentUriAsync(target);
      await IntentLauncher.startActivityAsync('android.intent.action.VIEW', {
        data: contentUri, type: 'application/vnd.android.package-archive', flags: 1,
      });
      handedOff = true;
    } catch (e) {
      if (!updateCancelled.current) Alert.alert('Could not install update', `${e instanceof Error ? e.message : String(e)}\n\nCheck install permission for IslamicLib or use the release page.`);
    } finally {
      if (!handedOff) await FileSystem.deleteAsync(target, { idempotent: true }).catch(() => {});
      updateTask.current = null; setUpdateDownload(null); setUpdateVerifying(false);
    }
  };

  useEffect(() => {
    setHexDraft((t.accent || '#a855f7').toUpperCase());
  }, [t.accent]);

  const refreshDownloads = () => {
    loadDownloadedTracks()
      .then((list) => setDownloadedTracks(list))
      .catch(() => {});
  };

  useEffect(() => {
    refreshDownloads();
    return onDownloadsChanged(refreshDownloads);
  }, []);

  const runUpdateCheck = async (silent = false) => {
    setCheckingUpdate(true);
    try {
      const res = await checkForMobileUpdates();
      setUpdateInfo(res);
      if (!silent && !res.hasUpdate) {
        Alert.alert('Up to Date', `IslamicLib v${res.currentVersion} is the latest release.`);
      }
    } catch {
      setUpdateInfo(null);
      if (!silent) Alert.alert('Update check unavailable', 'Could not check for updates. Check your connection and try again.');
    } finally {
      setCheckingUpdate(false);
    }
  };

  useEffect(() => {
    runUpdateCheck(true);
  }, []);

  const applyHexDraft = () => {
    const cleaned = hexDraft.trim();
    const withHash = cleaned.startsWith('#') ? cleaned : `#${cleaned}`;
    if (/^#[0-9a-fA-F]{6}$/.test(withHash)) {
      setAccent(withHash.toLowerCase());
    }
  };

  const filteredDownloads = useMemo(() => {
    const q = downloadSearch.trim().toLowerCase();
    if (!q) return downloadedTracks;
    return downloadedTracks.filter(
      (item: PlayerTrack) =>
        item.title.toLowerCase().includes(q) ||
        item.artist.toLowerCase().includes(q),
    );
  }, [downloadedTracks, downloadSearch]);

  const activeMaterialEntry = useMemo(
    () =>
      SURFACE_MATERIALS.find((m) => m.id === t.material) ?? SURFACE_MATERIALS[0],
    [t.material],
  );

  // Sub-screen header helper
  const renderSubHeader = (title: string, backTarget: SettingsSubScreen = 'main') => (
    <View style={styles.subHeader}>
      <Pressable
        onPress={() => setSubScreen(backTarget)}
        style={styles.backBtn}
        hitSlop={8}
        accessibilityLabel="Back"
      >
        <Ionicons name="arrow-back" size={18} color={t.text} />
      </Pressable>
      <Text style={styles.subHeaderTitle}>{title}</Text>
      {onClose ? (
        <Pressable onPress={onClose} style={styles.backBtn} hitSlop={8}>
          <Ionicons name="close" size={18} color={t.text2} />
        </Pressable>
      ) : (
        <View style={{ width: 36 }} />
      )}
    </View>
  );

  if (subScreen === 'account') {
    return <ScrollView style={styles.root} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      {renderSubHeader('Account')}
      {signedIn ? <AccountSettings /> : <Text style={styles.menuRowSub}>Sign in to manage your account.</Text>}
    </ScrollView>;
  }

  // ============================================================================
  // SCREEN 13: APPEARANCE / SELECT THEME
  // ============================================================================
  if (subScreen === 'appearance') {
    const filteredAtmospheres =
      t.appearanceMode === 'light'
        ? ATMOSPHERES.filter((a) => a.mode === 'light')
        : t.appearanceMode === 'dark'
          ? ATMOSPHERES.filter((a) => a.mode === 'dark')
          : ATMOSPHERES;

    return (
      <ScrollView style={styles.root} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {renderSubHeader('Appearance')}

        {/* Dark | Light | Auto segmented bar */}
        <View style={styles.segmentedBar}>
          {(
            [
              { id: 'dark', label: 'Dark' },
              { id: 'light', label: 'Light' },
              { id: 'system', label: 'Auto' },
            ] as const
          ).map((scheme) => {
            const active = t.appearanceMode === scheme.id;
            return (
              <Pressable
                key={scheme.id}
                onPress={() => setAppearanceMode(scheme.id)}
                style={[
                  styles.segmentItem,
                  active && { backgroundColor: t.accent },
                ]}
              >
                <Text
                  style={[
                    styles.segmentLabel,
                    { color: active ? '#ffffff' : t.text2 },
                  ]}
                >
                  {scheme.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <Text style={styles.sectionLabel}>SELECT THEME</Text>

        {/* 3-Column Visual Theme Preview Cards (Screen 13) */}
        <View style={styles.themeGrid}>
          {filteredAtmospheres.map((def) => {
            const active = t.themeId === def.id;
            const previewAccent = active ? t.accent : def.accent;
            return (
              <Pressable
                key={def.id}
                onPress={() => setTheme(def.id as ThemeId)}
                style={[
                  styles.themeCard,
                  {
                    backgroundColor: def.surface,
                    borderColor: active ? t.accent : t.lineStrong,
                    borderWidth: active ? 2 : 1,
                  },
                ]}
              >
                {/* Miniature UI Preview Box */}
                <View style={[styles.themeMiniScreen, { backgroundColor: def.bg }]}>
                  <View style={[styles.themeMiniTopBar, { backgroundColor: def.surface2 }]} />
                  <View style={styles.themeMiniBody}>
                    <View
                      style={[
                        styles.themeMiniArt,
                        { backgroundColor: withAlpha(previewAccent, 0.28) },
                      ]}
                    />
                    <View style={{ flex: 1, gap: 4 }}>
                      <View
                        style={{
                          height: 5,
                          width: '80%',
                          borderRadius: 3,
                          backgroundColor: def.text,
                          opacity: 0.75,
                        }}
                      />
                      <View
                        style={{
                          height: 4,
                          width: '55%',
                          borderRadius: 2,
                          backgroundColor: previewAccent,
                        }}
                      />
                    </View>
                  </View>
                  <View
                    style={[
                      styles.themeMiniPill,
                      { backgroundColor: previewAccent },
                    ]}
                  />
                </View>

                <View style={styles.themeCardFooter}>
                  <Text
                    style={[
                      styles.themeCardTitle,
                      { color: def.text },
                    ]}
                    numberOfLines={1}
                  >
                    {def.name}
                  </Text>
                  {active && (
                    <Ionicons name="checkmark-circle" size={15} color={t.accent} />
                  )}
                </View>
              </Pressable>
            );
          })}
        </View>

        {/* Quick navigation cards to Screen 14 (Surface Material) & Screen 15 (Accent Color) */}
        <View style={{ gap: 8, marginTop: 18 }}>
          <Pressable
            onPress={() => setSubScreen('material')}
            style={styles.menuRow}
          >
            <View style={[styles.menuIconWrap, { backgroundColor: t.accentSoft12 }]}>
              <Ionicons name="layers-outline" size={18} color={t.accent} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.menuRowTitle}>Surface Material</Text>
              <Text style={styles.menuRowSub}>
                {activeMaterialEntry.name} · {activeMaterialEntry.detail}
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={17} color={t.text3} />
          </Pressable>

          <Pressable
            onPress={() => setSubScreen('accent')}
            style={styles.menuRow}
          >
            <View style={[styles.menuIconWrap, { backgroundColor: t.accentSoft12 }]}>
              <Ionicons name="color-palette-outline" size={18} color={t.accent} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.menuRowTitle}>Accent Color</Text>
              <Text style={styles.menuRowSub}>
                {t.accent.toUpperCase()} · Tap to customize
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={17} color={t.text3} />
          </Pressable>
        </View>

        {/* Power Mode Card (bottom of Screen 13) */}
        <View style={[styles.powerModeCard, { marginTop: 14 }]}>
          {/*
            Same clipping bug as the About card: the description column had no
            `flex: 1`, so the 40-character "Balanced · 30 fps visuals, blur &
            ambient glow" line forced the row wider than the card and the
            Balanced/Saver pill was cut off at the right edge. Constrain the
            text, let the badge keep its size, and let the description wrap.
          */}
          <View style={styles.powerModeRow}>
            <View style={[styles.menuIconWrap, { backgroundColor: t.accentSoft12 }]}>
              <Ionicons name="flash-outline" size={18} color={t.accent} />
            </View>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={styles.menuRowTitle} numberOfLines={1}>
                Power Mode
              </Text>
              <Text style={styles.menuRowSub} numberOfLines={2}>
                {powerMode === 'balanced'
                  ? 'Balanced · 30 fps visuals, blur & ambient glow'
                  : 'Battery Saver · 10 fps visuals, no blur or glow'}
              </Text>
            </View>
            <Pressable
              onPress={() =>
                setPowerMode(powerMode === 'balanced' ? 'power-saver' : 'balanced')
              }
              style={[styles.powerBadge, { backgroundColor: t.accent }]}
              accessibilityRole="button"
              accessibilityLabel={`Power mode: ${powerMode === 'balanced' ? 'Balanced' : 'Battery Saver'}. Tap to switch.`}
            >
              <Text style={{ color: '#fff', fontSize: 11, fontFamily: t.fonts.uiBold }} numberOfLines={1}>
                {powerMode === 'balanced' ? 'Balanced' : 'Saver'}
              </Text>
            </Pressable>
          </View>
        </View>
      </ScrollView>
    );
  }

  // ============================================================================
  // SCREEN 14: SURFACE MATERIAL
  // ============================================================================
  if (subScreen === 'material') {
    return (
      <ScrollView style={styles.root} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {renderSubHeader('Surface Material', 'appearance')}

        {/* Live Surface Preview Card (top of Screen 14) */}
        <View
          style={[
            styles.livePreviewBox,
            {
              backgroundColor: t.surface,
              borderColor: t.material === 'paper' ? t.accent : t.lineStrong,
              borderWidth: t.material === 'paper' ? 1.5 : 1,
            },
          ]}
        >
          <LinearGradient
            colors={[withAlpha(t.accent, 0.2), 'transparent']}
            style={StyleSheet.absoluteFill}
          />
          <Text style={[styles.sectionLabel, { marginTop: 0, marginBottom: 8 }]}>
            LIVE SURFACE PREVIEW · {activeMaterialEntry.name.toUpperCase()}
          </Text>
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 12,
              padding: 12,
              borderRadius: 14,
              backgroundColor: t.surface2,
              borderWidth: 1,
              borderColor: t.line,
            }}
          >
            <View
              style={{
                width: 42,
                height: 42,
                borderRadius: 11,
                backgroundColor: t.accentSoft12,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Ionicons name="musical-notes" size={20} color={t.accent} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ color: t.text, fontSize: 13.5, fontFamily: t.fonts.uiBold }}>
                Nidaa · نشيدة جديدة
              </Text>
              <Text style={{ color: t.text2, fontSize: 11.5, marginTop: 2 }}>
                Rijal Al Fajr · {activeMaterialEntry.name} Surface
              </Text>
            </View>
            <View
              style={{
                width: 32,
                height: 32,
                borderRadius: 16,
                backgroundColor: t.accent,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Ionicons name="play" size={15} color="#fff" style={{ marginLeft: 1.5 }} />
            </View>
          </View>
        </View>

        <Text style={styles.sectionLabel}>CHOOSE SURFACE MATERIAL</Text>

        {/* Radio Selection Cards (Default, Glass, Elevated, Outline, etc.) */}
        <View style={{ gap: 10 }}>
          {SURFACE_MATERIALS.map((mat) => {
            const active = t.material === mat.id;
            return (
              <Pressable
                key={mat.id}
                onPress={() => setMaterial(mat.id as SurfaceMaterial)}
                style={[
                  styles.radioCard,
                  {
                    backgroundColor: t.surface,
                    borderColor: active ? t.accent : t.line,
                    borderWidth: active ? 1.5 : 1,
                  },
                ]}
              >
                <View style={{ flex: 1 }}>
                  <Text style={styles.menuRowTitle}>{mat.name}</Text>
                  <Text style={styles.menuRowSub}>{mat.detail}</Text>
                </View>
                <View
                  style={[
                    styles.radioOuter,
                    { borderColor: active ? t.accent : t.text3 },
                  ]}
                >
                  {active && (
                    <View style={[styles.radioInner, { backgroundColor: t.accent }]} />
                  )}
                </View>
              </Pressable>
            );
          })}
        </View>
      </ScrollView>
    );
  }

  // ============================================================================
  // SCREEN 15: ACCENT COLOR
  // ============================================================================
  if (subScreen === 'accent') {
    const activeHex = t.accent.toLowerCase();

    return (
      <ScrollView style={styles.root} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {renderSubHeader('Accent Color', 'appearance')}

        {/* Live Accent Preview Card (top of Screen 15) */}
        <View style={[styles.livePreviewBox, { backgroundColor: t.surface, borderColor: t.lineStrong }]}>
          <Text style={[styles.sectionLabel, { marginTop: 0, marginBottom: 10 }]}>
            LIVE ACCENT PREVIEW
          </Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <View
              style={{
                width: 46,
                height: 46,
                borderRadius: 14,
                overflow: 'hidden',
                backgroundColor: t.accentSoft12,
                borderWidth: 1,
                borderColor: t.accentSoft20,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Ionicons name="color-palette" size={20} color={t.accent} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ color: t.text, fontSize: 14, fontFamily: t.fonts.uiBold }}>
                Sample Track Title
              </Text>
              <Text style={{ color: t.accent, fontSize: 12, fontFamily: t.fonts.uiMedium, marginTop: 2 }}>
                Artist Name · Active Accent
              </Text>
            </View>
            <View
              style={{
                paddingHorizontal: 14,
                height: 34,
                borderRadius: 999,
                backgroundColor: t.accent,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Text style={{ color: '#fff', fontSize: 12, fontFamily: t.fonts.uiBold }}>
                Playing
              </Text>
            </View>
          </View>
        </View>

        <Text style={styles.sectionLabel}>PRESET SWATCHES</Text>

        {/* 4x2 Circular Color Swatches Grid (Screen 15) */}
        <View style={styles.swatchGrid}>
          {ACCENT_SWATCHES.map((swatch) => {
            const selected = activeHex === swatch.hex.toLowerCase();
            return (
              <Pressable
                key={swatch.id}
                onPress={() => {
                  setAccent(swatch.hex);
                  setHexDraft(swatch.hex.toUpperCase());
                }}
                style={styles.swatchCell}
              >
                <View
                  style={[
                    styles.swatchCircle,
                    {
                      backgroundColor: swatch.hex,
                      borderColor: selected ? '#ffffff' : 'transparent',
                      borderWidth: selected ? 3 : 0,
                    },
                  ]}
                >
                  {selected && <Ionicons name="checkmark" size={18} color="#ffffff" />}
                </View>
                <Text
                  style={[
                    styles.swatchLabel,
                    selected && { color: t.text, fontFamily: t.fonts.uiBold },
                  ]}
                >
                  {swatch.name}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <Text style={styles.sectionLabel}>CUSTOM COLOR (#HEX)</Text>
        <View style={styles.customHexCard}>
          <View
            style={[
              styles.customHexDot,
              { backgroundColor: /^#[0-9a-fA-F]{6}$/.test(hexDraft) ? hexDraft : t.accent },
            ]}
          />
          <TextInput
            value={hexDraft}
            onChangeText={setHexDraft}
            placeholder="#A855F7"
            placeholderTextColor={t.text3}
            autoCapitalize="characters"
            maxLength={7}
            style={styles.customHexInput}
          />
          <Pressable
            onPress={applyHexDraft}
            style={[styles.applyHexBtn, { backgroundColor: t.accent }]}
          >
            <Text style={{ color: '#fff', fontSize: 12, fontFamily: t.fonts.uiBold }}>
              Apply
            </Text>
          </Pressable>
        </View>
      </ScrollView>
    );
  }

  // ============================================================================
  // SUB-SCREEN: DOWNLOADS & STORAGE (with instant search!)
  // ============================================================================
  if (subScreen === 'downloads') {
    return (
      <ScrollView style={styles.root} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {renderSubHeader('Downloads & Storage')}

        <View style={styles.searchWrap}>
          <Ionicons name="search-outline" size={16} color={t.text3} />
          <TextInput
            value={downloadSearch}
            onChangeText={setDownloadSearch}
            placeholder="Search downloaded tracks…"
            placeholderTextColor={t.text3}
            style={styles.searchInput}
          />
          {downloadSearch.length > 0 && (
            <Pressable onPress={() => setDownloadSearch('')} hitSlop={8}>
              <Ionicons name="close-circle" size={16} color={t.text3} />
            </Pressable>
          )}
        </View>

        <View style={[styles.livePreviewBox, { marginTop: 12, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }]}>
          <View>
            <Text style={styles.menuRowTitle}>Offline Cache ({downloadedTracks.length} tracks)</Text>
            <Text style={styles.menuRowSub}>Saved in private device storage</Text>
          </View>
        </View>

        {filteredDownloads.length === 0 ? (
          <View style={{ paddingVertical: 36, alignItems: 'center', gap: 6 }}>
            <Ionicons name="cloud-download-outline" size={28} color={t.text3} />
            <Text style={styles.menuRowTitle}>
              {downloadSearch ? 'No Matching Downloads' : 'No Offline Tracks Yet'}
            </Text>
            <Text style={[styles.menuRowSub, { textAlign: 'center', maxWidth: 260 }]}>
              Tap the download icon on any track in the Online Catalog to save it for offline listening.
            </Text>
          </View>
        ) : (
          <View style={{ gap: 8, marginTop: 10 }}>
            {filteredDownloads.map((item) => (
              <Pressable
                key={item.id}
                onPress={() => player.playTrack(item)}
                style={styles.menuRow}
              >
                <Artwork seed={item.seed} label={item.title} uri={item.artworkUrl} size={42} radius={10} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.menuRowTitle} numberOfLines={1}>
                    {item.title}
                  </Text>
                  <Text style={styles.menuRowSub} numberOfLines={1}>
                    {item.artist}
                  </Text>
                </View>
                {item.onlineId && (
                  <Pressable
                    onPress={() => {
                      if (item.onlineId) removeDownload(item.onlineId);
                    }}
                    hitSlop={8}
                  >
                    <Ionicons name="trash-outline" size={17} color={t.text3} />
                  </Pressable>
                )}
              </Pressable>
            ))}
          </View>
        )}
      </ScrollView>
    );
  }

  // ============================================================================
  // SUB-SCREEN: ABOUT & UPDATES (GitHub Releases API + Formatted Release Notes)
  // ============================================================================
  if (subScreen === 'about') {
    return (
      <ScrollView style={styles.root} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {renderSubHeader('About IslamicLib')}

        <View style={styles.livePreviewBox}>
          {/*
            The version/subtitle block has to be allowed to shrink (`flex: 1` +
            `minWidth: 0`), otherwise the long "Checked against GitHub Releases ·
            ShariqYT/islamic_lib" line takes its full intrinsic width, pushes the
            Check Updates pill past the right edge of the card, and the button
            is clipped by `overflow: 'hidden'` on the box. The button then gets
            its own flexShrink: 0 so it is never the thing that gives way.
          */}
          <View style={styles.aboutVersionRow}>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={styles.menuRowTitle} numberOfLines={1}>
                IslamicLib v{APP_VERSION}
              </Text>
              <Text style={styles.menuRowSub} numberOfLines={2}>
                {updateInfo?.hasUpdate
                  ? `Update available · v${updateInfo.latestVersion}`
                  : updateInfo ? `Latest checked release · ${updateInfo.tagName}` : 'Update status not checked'}
              </Text>
            </View>
            <Pressable
              onPress={() => runUpdateCheck(false)}
              disabled={checkingUpdate}
              style={[styles.applyHexBtn, styles.aboutUpdateBtn, { backgroundColor: t.accent }]}
            >
              {checkingUpdate ? (
                <ActivityIndicator size="small" color="#fff" />
              ) : (
                <Text
                  style={{ color: '#fff', fontSize: 11.5, fontFamily: t.fonts.uiBold }}
                  numberOfLines={1}
                >
                  Check Updates
                </Text>
              )}
            </Pressable>
          </View>

          <View style={{ marginTop: 12, paddingTop: 12, borderTopWidth: 1, borderTopColor: t.line }}>
            <Text style={{ color: t.text, fontSize: 12.5, fontFamily: t.fonts.uiBold }}>Changes in this build</Text>
            <Text style={[styles.menuRowSub, { marginTop: 6 }]}>
              The mini-player and Now Playing show available recording artwork and use it for their backgrounds. When artwork is unavailable, the current theme remains visible.
            </Text>
          </View>
          <Text style={[styles.menuRowSub, { marginTop: 12 }]}>
            Video playback is not available in this app.
          </Text>
          {updateInfo?.notes ? (
            <View
              style={{
                marginTop: 12,
                paddingTop: 12,
                borderTopWidth: 1,
                borderTopColor: t.line,
              }}
            >
              <Text style={{ color: t.text, fontSize: 12.5, fontFamily: t.fonts.uiBold }}>
                Release Notes · v{updateInfo.latestVersion}
              </Text>
              <FormattedReleaseNotes markdown={updateInfo.notes} theme={t} />
            </View>
          ) : null}

          {updateInfo?.hasUpdate && (
            <Pressable
              onPress={() => {
                if (updateDownload !== null) {
                  updateCancelled.current = true;
                  void updateTask.current?.cancelAsync().catch(() => {});
                } else void downloadUpdate();
              }}
              style={[
                styles.applyHexBtn,
                {
                  marginTop: 14,
                  backgroundColor: t.accent,
                  height: 40,
                  justifyContent: 'center',
                },
              ]}
            >
              <Text style={{ color: '#fff', fontSize: 12.5, fontFamily: t.fonts.uiBold }}>
                {updateDownload !== null ? (updateVerifying ? 'Cancel verification' : `Cancel download · ${updateDownload}%`) : `Download & Install v${updateInfo.latestVersion}`}
              </Text>
            </Pressable>
          )}
        </View>
      </ScrollView>
    );
  }

  // ============================================================================
  // SCREEN 12: SETTINGS MAIN MENU
  // ============================================================================
  return (
    <ScrollView style={styles.root} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
      {/* Top Bar */}
      <View style={styles.mainHeader}>
        <View><Text style={[styles.sectionLabel, { marginTop: 0, marginBottom: 4, color: t.accent }]}>YOUR ACCOUNT</Text><Text accessibilityRole="header" style={styles.mainTitle}>Settings</Text></View>
        {onClose && (
          <Pressable onPress={onClose} style={styles.backBtn} hitSlop={8}>
            <Ionicons name="close" size={18} color={t.text2} />
          </Pressable>
        )}
      </View>

      {/* Profile / Listener Card (Screen 12) */}
      <View style={styles.profileCard}>
        <LinearGradient
          colors={[t.accent, '#4f46e5']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.profileAvatar}
        >
          <Ionicons name="person-outline" size={23} color="#ffffff" />
        </LinearGradient>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={styles.profileName} numberOfLines={1}>
            {signedIn ? profileName : 'Not signed in'}
          </Text>
          <Text style={styles.profileSub}>
            {signedIn ? `Signed in${role ? ` · ${role}` : ''}` : 'Sign in for sync, downloads & favorites'}
            {' · v'}{APP_VERSION}
          </Text>
        </View>
        <Pressable
          onPress={() => (signedIn ? onSignOut?.() : onSignIn?.())}
          style={[styles.profileBadge, { backgroundColor: t.accentSoft12, borderColor: t.accentSoft20 }]}
          accessibilityRole="button"
          accessibilityLabel={signedIn ? 'Sign out' : 'Sign in'}
        >
          <Text style={{ color: t.accent, fontSize: 10.5, fontFamily: t.fonts.uiBold }}>
            {signedIn ? 'SIGN OUT' : 'SIGN IN'}
          </Text>
        </Pressable>
      </View>

      {signedIn && <Pressable onPress={() => setSubScreen('account')} style={styles.menuRow} accessibilityRole="button">
        <View style={styles.menuIconWrap}><Ionicons name="person-circle-outline" size={20} color={t.accent} /></View>
        <View style={{ flex: 1, minWidth: 0 }}><Text style={styles.menuRowTitle}>Account settings</Text><Text style={styles.menuRowSub}>Profile, security and notifications</Text></View>
        <Ionicons name="chevron-forward" size={18} color={t.text3} />
      </Pressable>}

      <Text style={styles.sectionLabel}>CUSTOMIZATION</Text>
      <View style={{ gap: 8 }}>
        <Pressable onPress={() => setSubScreen('appearance')} style={styles.menuRow}>
          <View style={[styles.menuIconWrap, { backgroundColor: t.accentSoft12 }]}>
            <Ionicons name="color-wand-outline" size={18} color={t.accent} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.menuRowTitle}>Appearance & Themes</Text>
            <Text style={styles.menuRowSub}>
              {t.atmosphere.name} ({t.atmosphere.hint}) · {powerMode.toUpperCase()} mode
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={17} color={t.text3} />
        </Pressable>

        <Pressable onPress={() => setSubScreen('material')} style={styles.menuRow}>
          <View style={[styles.menuIconWrap, { backgroundColor: t.accentSoft12 }]}>
            <Ionicons name="layers-outline" size={18} color={t.accent} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.menuRowTitle}>Surface Material</Text>
            <Text style={styles.menuRowSub}>
              {activeMaterialEntry.name} · {activeMaterialEntry.detail}
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={17} color={t.text3} />
        </Pressable>

        <Pressable onPress={() => setSubScreen('accent')} style={styles.menuRow}>
          <View style={[styles.menuIconWrap, { backgroundColor: t.accentSoft12 }]}>
            <Ionicons name="color-palette-outline" size={18} color={t.accent} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.menuRowTitle}>Accent Color</Text>
            <Text style={styles.menuRowSub}>
              {t.accent.toUpperCase()} · 8 studio swatches + custom HEX
            </Text>
          </View>
          <View style={[styles.accentPreviewDot, { backgroundColor: t.accent }]} />
          <Ionicons name="chevron-forward" size={17} color={t.text3} />
        </Pressable>
      </View>

      <Text style={styles.sectionLabel}>PLAYBACK & STORAGE</Text>
      <View style={{ gap: 8 }}>
        <Pressable
          onPress={() => {
            onClose?.();
            player.setExpanded(true);
          }}
          style={styles.menuRow}
        >
          <View style={[styles.menuIconWrap, { backgroundColor: t.accentSoft12 }]}>
            <Ionicons name="options-outline" size={18} color={t.accent} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.menuRowTitle}>Audio, 5-Band EQ & Hearing Safety</Text>
            <Text style={styles.menuRowSub}>
              Volume {Math.round(player.volume * 100)}% (1% steps) · 50%+ Ear Protection enabled
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={17} color={t.text3} />
        </Pressable>

        <Pressable onPress={() => setSubScreen('downloads')} style={styles.menuRow}>
          <View style={[styles.menuIconWrap, { backgroundColor: t.accentSoft12 }]}>
            <Ionicons name="cloud-download-outline" size={18} color={t.accent} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.menuRowTitle}>Downloads & Offline Storage</Text>
            <Text style={styles.menuRowSub}>
              {downloadedTracks.length} tracks cached for offline listening
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={17} color={t.text3} />
        </Pressable>
      </View>

      <Text style={styles.sectionLabel}>SYSTEM, TOUR & UPDATES</Text>
      <View style={{ gap: 8 }}>
        {onStartTour && (
          <Pressable
            onPress={() => {
              onClose?.();
              onStartTour();
            }}
            style={styles.menuRow}
          >
            <View style={[styles.menuIconWrap, { backgroundColor: t.accentSoft12 }]}>
              <Ionicons name="compass-outline" size={18} color={t.accent} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.menuRowTitle}>Take the Guided Tour</Text>
              <Text style={styles.menuRowSub}>
                Step-by-step interactive walkthrough of IslamicLib Player
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={17} color={t.text3} />
          </Pressable>
        )}

        {onStartOnboarding && (
          <Pressable
            onPress={() => {
              onClose?.();
              onStartOnboarding();
            }}
            style={styles.menuRow}
          >
            <View style={[styles.menuIconWrap, { backgroundColor: t.accentSoft12 }]}>
              <Ionicons name="person-circle-outline" size={18} color={t.accent} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.menuRowTitle}>Welcome, Onboarding & Sign In</Text>
              <Text style={styles.menuRowSub}>
                Account benefits, cloud sync details & sign-in screen
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={17} color={t.text3} />
          </Pressable>
        )}

        {onOpenReport && (
          <Pressable
            onPress={() => {
              onClose?.();
              onOpenReport();
            }}
            style={styles.menuRow}
          >
            <View style={[styles.menuIconWrap, { backgroundColor: t.accentSoft12 }]}>
              <Ionicons name="bug-outline" size={18} color={t.accent} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.menuRowTitle}>Report a Bug or Suggestion</Text>
              <Text style={styles.menuRowSub}>
                Send feedback with diagnostics or open a GitHub Issue
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={17} color={t.text3} />
          </Pressable>
        )}

        <Pressable onPress={() => setSubScreen('about')} style={styles.menuRow}>
          <View style={[styles.menuIconWrap, { backgroundColor: t.accentSoft12 }]}>
            <Ionicons name="information-circle-outline" size={18} color={t.accent} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.menuRowTitle}>About IslamicLib & Updates</Text>
            <Text style={styles.menuRowSub}>
              v{APP_VERSION} · Live GitHub Releases updater & changelog
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={17} color={t.text3} />
        </Pressable>
      </View>
    </ScrollView>
  );
}

const createStyles = (t: ReturnType<typeof useTheme>) =>
  StyleSheet.create({
    root: {
      flex: 1,
      backgroundColor: t.bg,
    },
    content: {
      paddingHorizontal: 16,
      paddingTop: 12,
      paddingBottom: 120,
    },
    mainHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: 14,
    },
    mainTitle: {
      color: t.text,
      fontSize: 28,
      fontFamily: t.fonts.uiBold,
      letterSpacing: -0.7,
    },
    subHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: 16,
    },
    backBtn: {
      width: 48,
      height: 48,
      borderRadius: 11,
      backgroundColor: t.surface,
      borderWidth: 1,
      borderColor: t.line,
      alignItems: 'center',
      justifyContent: 'center',
    },
    subHeaderTitle: {
      color: t.text,
      fontSize: 17,
      fontFamily: t.fonts.uiBold,
    },
    profileCard: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      padding: 18,
      borderRadius: 22,
      backgroundColor: t.surface2,
      borderWidth: 1,
      borderColor: t.lineStrong,
    },
    profileAvatar: {
      width: 46,
      height: 46,
      borderRadius: 23,
      alignItems: 'center',
      justifyContent: 'center',
    },
    profileAvatarText: {
      color: '#ffffff',
      fontSize: 18,
      fontFamily: t.fonts.uiBold,
    },
    profileName: {
      color: t.text,
      fontSize: 15,
      fontFamily: t.fonts.uiBold,
    },
    profileSub: {
      color: t.text2,
      fontSize: 12,
      fontFamily: t.fonts.ui,
      marginTop: 2,
    },
    profileBadge: {
      minHeight: 48,
      justifyContent: 'center',
      paddingHorizontal: 10,
      paddingVertical: 5,
      borderRadius: 999,
      borderWidth: 1,
    },
    sectionLabel: {
      color: t.text3,
      fontSize: 10.5,
      fontFamily: t.fonts.uiBold,
      letterSpacing: 1.2,
      marginTop: 18,
      marginBottom: 8,
    },
    menuRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      padding: 16,
      borderRadius: 18,
      minHeight: 72,
      backgroundColor: t.surface,
      borderWidth: 1,
      borderColor: t.line,
    },
    menuIconWrap: {
      width: 36,
      height: 36,
      borderRadius: 10,
      alignItems: 'center',
      justifyContent: 'center',
    },
    menuRowTitle: {
      color: t.text,
      fontSize: 13.5,
      fontFamily: t.fonts.uiBold,
    },
    menuRowSub: {
      color: t.text2,
      fontSize: 11.5,
      fontFamily: t.fonts.ui,
      marginTop: 2,
    },
    accentPreviewDot: {
      width: 16,
      height: 16,
      borderRadius: 8,
    },
    segmentedBar: {
      flexDirection: 'row',
      padding: 4,
      borderRadius: 13,
      backgroundColor: t.surface,
      borderWidth: 1,
      borderColor: t.line,
      gap: 4,
    },
    segmentItem: {
      flex: 1,
      minHeight: 48,
      borderRadius: 10,
      alignItems: 'center',
      justifyContent: 'center',
    },
    segmentLabel: {
      fontSize: 12.5,
      fontFamily: t.fonts.uiBold,
    },
    themeGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 10,
    },
    themeCard: {
      width: '31%',
      flexGrow: 1,
      borderRadius: 14,
      padding: 8,
      gap: 7,
    },
    themeMiniScreen: {
      height: 64,
      borderRadius: 9,
      padding: 6,
      justifyContent: 'space-between',
    },
    themeMiniTopBar: {
      height: 6,
      width: '50%',
      borderRadius: 3,
    },
    themeMiniBody: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
    },
    themeMiniArt: {
      width: 18,
      height: 18,
      borderRadius: 5,
    },
    themeMiniPill: {
      height: 5,
      width: '70%',
      borderRadius: 3,
    },
    themeCardFooter: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    themeCardTitle: {
      fontSize: 11.5,
      fontFamily: t.fonts.uiBold,
    },
    powerModeCard: {
      padding: 13,
      borderRadius: 15,
      backgroundColor: t.surface,
      borderWidth: 1,
      borderColor: t.line,
    },
    powerBadge: {
      minHeight: 48,
      justifyContent: 'center',
      flexShrink: 0,
      paddingHorizontal: 12,
      paddingVertical: 6,
      borderRadius: 999,
    },
    powerModeRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
    },
    livePreviewBox: {
      padding: 14,
      borderRadius: 16,
      backgroundColor: t.surface,
      borderWidth: 1,
      borderColor: t.lineStrong,
      overflow: 'hidden',
    },
    radioCard: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      padding: 14,
      borderRadius: 15,
    },
    radioOuter: {
      width: 20,
      height: 20,
      borderRadius: 10,
      borderWidth: 2,
      alignItems: 'center',
      justifyContent: 'center',
    },
    radioInner: {
      width: 10,
      height: 10,
      borderRadius: 5,
    },
    swatchGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 12,
      justifyContent: 'space-between',
    },
    swatchCell: {
      width: '22%',
      alignItems: 'center',
      gap: 6,
      marginBottom: 4,
    },
    swatchCircle: {
      width: 46,
      height: 46,
      borderRadius: 23,
      alignItems: 'center',
      justifyContent: 'center',
    },
    swatchLabel: {
      color: t.text2,
      fontSize: 11.5,
      fontFamily: t.fonts.uiMedium,
    },
    customHexCard: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      padding: 10,
      borderRadius: 14,
      backgroundColor: t.surface,
      borderWidth: 1,
      borderColor: t.line,
    },
    customHexDot: {
      width: 28,
      height: 28,
      borderRadius: 14,
    },
    customHexInput: {
      flex: 1,
      color: t.text,
      fontSize: 14,
      fontFamily: t.fonts.uiSemiBold,
      paddingVertical: 4,
    },
    applyHexBtn: {
      paddingHorizontal: 14,
      minHeight: 48,
      borderRadius: 10,
      alignItems: 'center',
      justifyContent: 'center',
    },
    aboutVersionRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
    },
    aboutUpdateBtn: {
      flexShrink: 0,
    },
    searchWrap: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      height: 40,
      borderRadius: 12,
      paddingHorizontal: 12,
      backgroundColor: t.surface,
      borderWidth: 1,
      borderColor: t.line,
    },
    searchInput: {
      flex: 1,
      color: t.text,
      fontSize: 13,
      fontFamily: t.fonts.ui,
      paddingVertical: 0,
    },
  });
