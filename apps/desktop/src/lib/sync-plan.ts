import { mergeSyncCollection, type PortablePlaylist, type PortableTrack } from "./portable-sync";

export type SyncSettings = {
  theme: string; accent: string; surfaceMaterial: string; appearanceMode: string; powerMode: string;
  volume: number; speed: number; shuffle: boolean; repeatMode: string; uiLanguage: string;
  audioEffects?: { reverb: number; muffled: number; bass: number };
  audioEffectPreset?: "off" | "slowed" | "reverb" | "muffled" | "bass" | "custom";
  equalizer?: number[]; equalizerPreset?: string; equalizerEnabled?: boolean;
  visualizerQuality?: "efficient" | "balanced" | "high";
  visualizerFps?: "auto" | 15 | 30 | 60 | 75 | 90 | 120 | 144 | 200 | 240 | 360;
  viz?: string; zenMode?: boolean; sidebarCollapsed?: boolean;
  crossfade?: { enabled: boolean; seconds: number };
  quranTranslation?: string; quranReciter?: string; quranFontSize?: number; quranMemorise?: boolean; tafsirSlug?: string | null;
  prayerPlaceId?: string; prayerMethod?: string; prayerMadhab?: string;
  prayerCustom?: { latitude: number; longitude: number; label: string } | null; prayerAlerts?: boolean;
  dhikrPresetId?: string; dhikrTarget?: number;
};
export type SyncInsight = { id: string; plays: number; seconds: number };
export type SyncDownload = { onlineId: string; slug: string };
export type SyncDocument = {
  version: 1;
  tracks: PortableTrack[];
  playlists: PortablePlaylist[];
  favorites: string[];
  recentIds: string[];
  insights: SyncInsight[];
  downloads: SyncDownload[];
  settings: SyncSettings;
};
export type SyncConflict = { area: string; id: string; local: unknown; remote: unknown; base: unknown };

/** Make a deterministic three-way plan. No side effects; callers must not save a plan with conflicts. */
export function planSync(base: SyncDocument | null, local: SyncDocument, remote: SyncDocument | null, choices: Record<string, "local" | "remote"> = {}): { data: SyncDocument | null; conflicts: SyncConflict[] } {
  if (!remote) return { data: local, conflicts: [] };
  const conflicts: SyncConflict[] = [];
  const eq = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
  const records = <T>(items: T[], key: (item: T) => string) => {
    const result: Record<string, T> = Object.create(null) as Record<string, T>;
    for (const item of items) {
      const id = key(item);
      if (Object.prototype.hasOwnProperty.call(result, id)) throw new Error(`Duplicate sync identity in ${id}`);
      result[id] = item;
    }
    return result;
  };
  const merge = <T>(area: string, before: Record<string, T>, here: Record<string, T>, there: Record<string, T>): Record<string, T> => {
    const outcome = mergeSyncCollection(before, here, there, eq);
    for (const conflict of outcome.conflicts) {
      const choice = choices[JSON.stringify([area, conflict.id])];
      if (!choice) conflicts.push({ area, id: conflict.id, base: conflict.base, local: conflict.local, remote: conflict.remote });
      else {
        const selected = choice === "local" ? conflict.local : conflict.remote;
        if (selected.present) outcome.merged[conflict.id] = selected.value;
      }
    }
    return outcome.merged;
  };
  const byId = <T>(area: string, before: T[], here: T[], there: T[], key: (item: T) => string) => Object.values(merge(area, records(before, key), records(here, key), records(there, key)));
  const membership = (area: string, before: string[], here: string[], there: string[]) => {
    const setRecord = (list: string[]) => Object.fromEntries(list.map((id) => [id, true]));
    const selected = merge(area, setRecord(before), setRecord(here), setRecord(there));
    return [...new Set([...here, ...there])].filter((id) => selected[id]);
  };
  const settings = merge("Settings", base?.settings ?? {}, local.settings, remote.settings) as SyncSettings;
  // Recents are ordered; simultaneous changes are a conflict rather than an invented chronology.
  const recents = merge("Recently played", base ? { order: base.recentIds } : {}, { order: local.recentIds }, { order: remote.recentIds });
  const data: SyncDocument = {
    version: 1,
    tracks: byId("Library", base?.tracks ?? [], local.tracks, remote.tracks, (item) => item.id),
    playlists: byId("Playlists", base?.playlists ?? [], local.playlists, remote.playlists, (item) => item.id),
    favorites: membership("Favorites", base?.favorites ?? [], local.favorites, remote.favorites),
    recentIds: recents.order ?? [],
    insights: byId("Insights", base?.insights ?? [], local.insights, remote.insights, (item) => item.id),
    downloads: byId("Downloads", base?.downloads ?? [], local.downloads, remote.downloads, (item) => item.onlineId),
    settings,
  };
  if (conflicts.length) return { data: null, conflicts };
  const ids = new Set(data.tracks.map((track) => track.id));
  const missing = [...data.favorites, ...data.recentIds, ...data.insights.map((item) => item.id), ...data.playlists.flatMap((item) => item.ids)].filter((id) => !ids.has(id));
  if (missing.length) return { data: null, conflicts: [...new Set(missing)].map((id) => ({ area: "Missing track metadata", id, base: null, local: null, remote: null })) };
  return { data, conflicts: [] };
}
