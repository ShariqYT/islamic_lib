import { apiBase, apiJson } from "./api";
import { usePlayer } from "../stores/player";
import { exportSyncData } from "../lib/sync-export";
import { importSyncData } from "../lib/sync-import";
import { planSync, type SyncConflict, type SyncDocument } from "../lib/sync-plan";
import type { LocalIdentityMap } from "../lib/portable-sync";
import type { AppearanceMode, PowerMode, SurfaceMaterial, ThemeId, UiLanguage } from "../types";
import { replaceTracks } from "../data/tracks";

interface SavedLocal { identities: LocalIdentityMap; base: SyncDocument | null }
interface Remote { userId: string; revision: number; data: SyncDocument | null }
let sessionEpoch = 0;
usePlayer.subscribe((state, previous) => {
  if (state.signedInEmail !== previous.signedInEmail || state.apiBaseUrl !== previous.apiBaseUrl) sessionEpoch += 1;
});
export interface SyncPreview {
  userId: string; email: string; sessionEpoch: number; revision: number; local: SyncDocument; base: SyncDocument | null; remote: SyncDocument | null;
  identities: LocalIdentityMap; conflicts: SyncConflict[];
}
const storageKey = (userId: string) => `islamiclib-desktop-sync-v1:${apiBase()}:${userId}`;
function loadLocal(userId: string): SavedLocal {
  const raw = localStorage.getItem(storageKey(userId));
  if (!raw) return { identities: {}, base: null };
  try {
    const parsed = JSON.parse(raw) as SavedLocal;
    if (!parsed || typeof parsed.identities !== "object" || !parsed.identities || !(parsed.base === null || parsed.base?.version === 1)) throw new Error();
    return parsed;
  } catch { throw new Error("Local sync history could not be read. No account data was changed."); }
}
function saveLocal(userId: string, saved: SavedLocal) {
  try { localStorage.setItem(storageKey(userId), JSON.stringify(saved)); }
  catch { throw new Error("Could not save local sync history. Free device storage and try again."); }
}
function assertSession(email: string, epoch: number) {
  if (sessionEpoch !== epoch || usePlayer.getState().signedInEmail !== email) throw new Error("Your signed-in account changed. Please start sync again.");
}
function exportLocal(identities: LocalIdentityMap, base: SyncDocument | null) {
  const result = exportSyncData(usePlayer.getState(), identities, () => crypto.randomUUID());
  // Remote download references are not local files. Retain them without ever
  // manufacturing a path or reporting them as downloaded on this device.
  const downloads = new Map((base?.downloads ?? []).map((item) => [item.onlineId, item]));
  for (const item of result.data.downloads) downloads.set(item.onlineId, item);
  result.data.downloads = [...downloads.values()];
  return result;
}

/** This prepares a review only. It never writes account data. */
export async function prepareDesktopSync(): Promise<SyncPreview> {
  const email = usePlayer.getState().signedInEmail;
  if (!email) throw new Error("Sign in to sync.");
  const epoch = sessionEpoch;
  const remote = await apiJson<Remote>("GET", "/api/library/desktop-sync");
  assertSession(email, epoch);
  if (!/^[0-9a-f]{24}$/i.test(remote.userId) || !Number.isSafeInteger(remote.revision) || remote.revision < 0 || (remote.data !== null && remote.data.version !== 1)) throw new Error("Unsupported account sync data.");
  const saved = loadLocal(remote.userId);
  const local = exportLocal(saved.identities, saved.base);
  // Preserve generated IDs even if the review is cancelled. Never upload this map.
  saveLocal(remote.userId, { identities: local.identities, base: saved.base });
  const plan = planSync(saved.base, local.data, remote.data);
  return { userId: remote.userId, email, sessionEpoch: epoch, revision: remote.revision, local: local.data, base: saved.base, remote: remote.data, identities: local.identities, conflicts: plan.conflicts };
}

/** Save only a fully reviewed plan using the account's revision as compare-and-swap. */
export async function commitDesktopSync(preview: SyncPreview, choices: Record<string, "local" | "remote">): Promise<void> {
  assertSession(preview.email, preview.sessionEpoch);
  const planned = planSync(preview.base, preview.local, preview.remote, choices);
  if (!planned.data || planned.conflicts.length) throw new Error("Resolve every sync conflict first.");
  const latest = exportLocal(preview.identities, preview.base);
  if (JSON.stringify(latest.data) !== JSON.stringify(preview.local)) throw new Error("Data changed during review. Start sync again (pause playback if necessary).");
  // Compute import before the write so malformed or incomplete references cannot be applied.
  const imported = importSyncData(planned.data, usePlayer.getState().trackSnapshots, latest.identities);
  const result = await apiJson<{ userId: string; revision: number }>("PUT", "/api/library/desktop-sync", {
    expectedUserId: preview.userId, expectedRevision: preview.revision, data: planned.data,
  });
  assertSession(preview.email, preview.sessionEpoch);
  if (result.userId !== preview.userId || result.revision !== preview.revision + 1) throw new Error("Unexpected sync response. Start sync again.");
  const after = exportLocal(latest.identities, preview.base);
  if (JSON.stringify(after.data) !== JSON.stringify(preview.local)) throw new Error("Your account was saved, but this device changed during sync. Start sync again to review both copies.");
  const settings = planned.data.settings;
  const tracks = usePlayer.getState().tracks.map((track) => {
    const snapshot = imported.trackSnapshots[track.id];
    return snapshot ? { ...track, title: snapshot.title, reciter: snapshot.reciter, album: snapshot.album, duration: snapshot.duration, year: snapshot.year } : track;
  });
  replaceTracks(tracks);
  usePlayer.setState({
    tracks, trackSnapshots: imported.trackSnapshots, playlists: imported.playlists, favorites: imported.favorites,
    syncedDownloadRefs: planned.data.downloads,
    recentIds: imported.recentIds, playCounts: imported.playCounts, listeningSeconds: imported.listeningSeconds,
    theme: settings.theme as ThemeId, accent: settings.accent, surfaceMaterial: settings.surfaceMaterial as SurfaceMaterial,
    appearanceMode: settings.appearanceMode as AppearanceMode, powerMode: settings.powerMode as PowerMode,
    volume: settings.volume, speed: settings.speed, shuffle: settings.shuffle,
    repeatMode: settings.repeatMode as "off" | "one" | "all", uiLanguage: settings.uiLanguage as UiLanguage,
    ...(settings.audioEffects === undefined ? {} : { audioEffects: settings.audioEffects }),
    ...(settings.audioEffectPreset === undefined ? {} : { audioEffectPreset: settings.audioEffectPreset }),
    ...(settings.equalizer === undefined ? {} : { equalizer: settings.equalizer }),
    ...(settings.equalizerPreset === undefined ? {} : { equalizerPreset: settings.equalizerPreset }),
    ...(settings.equalizerEnabled === undefined ? {} : { equalizerEnabled: settings.equalizerEnabled }),
    ...(settings.visualizerQuality === undefined ? {} : { visualizerQuality: settings.visualizerQuality }),
    ...(settings.visualizerFps === undefined ? {} : { visualizerFps: settings.visualizerFps }),
    ...(settings.viz === undefined ? {} : { viz: settings.viz }),
    ...(settings.zenMode === undefined ? {} : { zenMode: settings.zenMode }),
    ...(settings.sidebarCollapsed === undefined ? {} : { sidebarCollapsed: settings.sidebarCollapsed }),
    ...(settings.crossfade === undefined ? {} : { crossfade: settings.crossfade }),
    ...(settings.quranTranslation === undefined ? {} : { quranTranslation: settings.quranTranslation }),
    ...(settings.quranReciter === undefined ? {} : { quranReciter: settings.quranReciter }),
    ...(settings.quranFontSize === undefined ? {} : { quranFontSize: settings.quranFontSize }),
    ...(settings.quranMemorise === undefined ? {} : { quranMemorise: settings.quranMemorise }),
    ...(settings.tafsirSlug === undefined ? {} : { tafsirSlug: settings.tafsirSlug }),
    ...(settings.prayerPlaceId === undefined ? {} : { prayerPlaceId: settings.prayerPlaceId }),
    ...(settings.prayerMethod === undefined ? {} : { prayerMethod: settings.prayerMethod }),
    ...(settings.prayerMadhab === undefined ? {} : { prayerMadhab: settings.prayerMadhab }),
    ...(settings.prayerCustom === undefined ? {} : { prayerCustom: settings.prayerCustom }),
    ...(settings.prayerAlerts === undefined ? {} : { prayerAlerts: settings.prayerAlerts }),
    ...(settings.dhikrPresetId === undefined ? {} : { dhikrPresetId: settings.dhikrPresetId }),
    ...(settings.dhikrTarget === undefined ? {} : { dhikrTarget: settings.dhikrTarget }),
  });
  // Advance the merge base only after the new local state has been applied.
  saveLocal(preview.userId, { identities: imported.identities, base: planned.data });
}
