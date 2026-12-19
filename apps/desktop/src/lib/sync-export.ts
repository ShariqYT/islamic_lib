import { buildPortableLibrary, type LocalIdentityMap } from "./portable-sync";
import type { SyncDocument, SyncSettings } from "./sync-plan";
import type { DownloadedTrack, TrackSnapshot } from "../types";

type SyncSource = {
  trackSnapshots: Record<string, TrackSnapshot>;
  playlists: { id: string; name: string; ids: string[] }[];
  favorites: string[];
  recentIds: string[];
  playCounts: Record<string, number>;
  listeningSeconds: Record<string, number>;
  downloads: Record<string, DownloadedTrack>;
} & SyncSettings;

/** Extract an allowlisted snapshot. The returned identities must remain on this device. */
export function exportSyncData(state: SyncSource, identities: LocalIdentityMap, makeId: () => string): { data: SyncDocument; identities: LocalIdentityMap } {
  const portable = buildPortableLibrary({ tracks: state.trackSnapshots, playlists: state.playlists, favorites: state.favorites, identities, makeId });
  if (portable.unresolved.length) throw new Error("Some favorites or playlist tracks are missing metadata. Sync has not changed your data.");
  const references = new Map<string, string>();
  for (const [id, track] of Object.entries(state.trackSnapshots)) {
    if (id.startsWith("browser-file:") || id.startsWith("blob:")) continue;
    const portableId = (track.source === "online" || track.source === "download") && track.onlineId && /^[0-9a-f]{24}$/i.test(track.onlineId)
      ? `online:${track.onlineId.toLowerCase()}`
      : portable.identities[id] ? `local:${portable.identities[id]!.toLowerCase()}` : null;
    if (portableId) references.set(id, portableId);
  }
  const reference = (id: string) => {
    const result = references.get(id);
    if (!result) throw new Error("Some listening data is missing track metadata. Sync has not changed your data.");
    return result;
  };
  const insights = [...new Set([...Object.keys(state.playCounts), ...Object.keys(state.listeningSeconds)])]
    .map((id) => ({ id: reference(id), plays: state.playCounts[id] ?? 0, seconds: state.listeningSeconds[id] ?? 0 }));
  if (new Set(portable.tracks.map((track) => track.id)).size !== portable.tracks.length || new Set(insights.map((item) => item.id)).size !== insights.length) {
    throw new Error("Multiple tracks refer to the same catalog recording. Review the library before syncing.");
  }
  const downloads = Object.values(state.downloads).map(({ onlineId, slug }) => ({ onlineId, slug }));
  const extraKeys = ["audioEffects", "audioEffectPreset", "equalizer", "equalizerPreset", "equalizerEnabled", "visualizerQuality", "visualizerFps", "viz", "zenMode", "sidebarCollapsed", "crossfade", "quranTranslation", "quranReciter", "quranFontSize", "quranMemorise", "tafsirSlug", "prayerPlaceId", "prayerMethod", "prayerMadhab", "prayerCustom", "prayerAlerts", "dhikrPresetId", "dhikrTarget"] as const;
  const extraSettings = Object.fromEntries(extraKeys.filter((key) => state[key] !== undefined).map((key) => [key, state[key]]));
  return {
    identities: portable.identities,
    data: {
      version: 1, tracks: portable.tracks, playlists: portable.playlists, favorites: portable.favorites,
      recentIds: state.recentIds.map(reference), insights, downloads,
      settings: { ...extraSettings, theme: state.theme, accent: state.accent, surfaceMaterial: state.surfaceMaterial, appearanceMode: state.appearanceMode, powerMode: state.powerMode, volume: state.volume, speed: state.speed, shuffle: state.shuffle, repeatMode: state.repeatMode, uiLanguage: state.uiLanguage },
    },
  };
}
