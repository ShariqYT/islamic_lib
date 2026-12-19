import { create } from "zustand";
import { countDhikr, changeDhikrTarget } from "../lib/dhikrCycle";
import { dhikrPresets } from "../services/worship";
import { playbackQueue } from "../lib/playbackQueue";
import { EFFECT_PRESETS, FLAT_EFFECTS, normalizeEffects, type EffectLevels, type EffectPreset } from "../lib/audioEffects";
import { detectGraphicsProfile } from "../lib/graphicsRecommendation";
import { isNativeDesktop } from "../services/adapters";
import { normalizeVisualizerMode } from "../lib/visualizer";
import { persist, createJSONStorage } from "zustand/middleware";
import type {
  AppearanceMode,
  Crossfade,
  DownloadedTrack,
  KhatamPlan,
  LocalReminder,
  PageId,
  PowerMode,
  QueueSnapshot,
  SleepTimer,
  SurfaceMaterial,
  ThemeId,
  Track,
  TrackSnapshot,
  UiLanguage,
  VisualizerQuality,
  VisualizerFps,
} from "../types";
import { DEFAULT_API_BASE, configureApiBase, setServerFavorite } from "../services/api";
import { themeAccent } from "../lib/themes";
import { isOfflineTrack, snapshotOf, snapshotToTrack } from "../lib/library";
import { tracks as libraryTracks, replaceTracks } from "../data/tracks";

type Store = {
  page: PageId;
  tracks: Track[];
  folders: string[];
  /** Snapshots of every track seen this session — persisted so favorites,
   *  recents, playlists and Insights survive folder removal. */
  trackSnapshots: Record<string, TrackSnapshot>;
  /** Individual audio files added via drag & drop (persisted, re-scanned on launch). */
  addedFiles: string[];
  /** Individual file paths or track ids explicitly removed by the user from the library. */
  excludedPaths: string[];
  libraryLoading: boolean;
  libraryError: string | null;
  currentId: string;
  playing: boolean;
  elapsed: number;
  /** Fractional playhead seconds — used for silky extrapolation. */
  elapsedFloat: number;
  /** Seconds of media buffered ahead (for the YouTube-style timeline). */
  buffered: number;
  queue: string[];
  favorites: string[];
  recentIds: string[];
  playCounts: Record<string, number>;
  theme: ThemeId;
  accent: string;
  surfaceMaterial: SurfaceMaterial;
  appearanceMode: AppearanceMode;
  powerMode: PowerMode;
  equalizer: number[];
  equalizerPreset: string;
  equalizerEnabled: boolean;
  audioEffects: EffectLevels;
  audioEffectPreset: EffectPreset;
  audioProcessing: "idle" | "active" | "unavailable";
  visualizerQuality: VisualizerQuality;
  visualizerFps: VisualizerFps;
  zenMode: boolean;
  miniPlayer: boolean;
  sidebarCollapsed: boolean;
  expanded: boolean;
  queueOpen: boolean;
  lyricsOpen: boolean;
  /** Multi-track selection (session only — never persisted). */
  selection: string[];
  selectionAnchor: string | null;
  /** Pending deep-link consumed by the albums/reciters pages on mount. */
  pageIntent: { kind: "album" | "reciter"; value: string } | null;
  query: string;
  volume: number;
  speed: number;
  shuffle: boolean;
  repeatMode: "off" | "all" | "one";
  viz: string;
  playlists: { id: string; name: string; ids: string[] }[];
  // Listening-time statistics (seconds accumulated per track).
  listeningSeconds: Record<string, number>;
  // Saved playback positions, keyed by track id (seconds).
  positions: Record<string, number>;
  // Sleep timer state.
  sleepTimer: SleepTimer;
  // Crossfade between consecutive tracks.
  crossfade: Crossfade;
  // Saved queue snapshots the user can restore.
  queueSnapshots: QueueSnapshot[];
  // Online catalog + account (website) state
  apiBaseUrl: string;
  signedInEmail: string | null;
  accountName: string;
  accountAvatar: string | null;
  unreadNotifications: number;
  downloads: Record<string, DownloadedTrack>;
  /** Catalog references synced from other devices; not offline files. Session only. */
  syncedDownloadRefs: { onlineId: string; slug: string }[];
  downloadingSlugs: string[];
  lastPlayerSyncAt: number;
  uiLanguage: UiLanguage;
  // Qur'an reader preferences
  quranTranslation: string;
  quranReciter: string;
  quranFontSize: number;
  quranBookmarks: string[];
  quranLastRead: string | null;
  quranMemorise: boolean;
  quranOpenRequest: { surah: number; verse: number } | null;
  tafsirSlug: string | null;
  khatamPlan: KhatamPlan | null;
  khatamReadingSession: { startId: number; surah: number; planCreatedAt: number } | null;
  // Prayer preferences
  prayerPlaceId: string;
  prayerMethod: string;
  prayerMadhab: string;
  prayerCustom: { latitude: number; longitude: number; label: string } | null;
  prayerAlerts: boolean;
  // Dhikr counter
  dhikrCounts: Record<string, number>;
  dhikrPresetId: string;
  dhikrTarget: number;
  dhikrCompleted: string[];
  // Personal reminders kept on this device
  localReminders: LocalReminder[];
  setPage: (page: PageId) => void;
  setApiBaseUrl: (url: string) => void;
  setSignedIn: (email: string | null) => void;
  setAccountName: (name: string) => void;
  setAccountAvatar: (url: string | null) => void;
  setUnreadNotifications: (count: number) => void;
  addOnlineTracks: (tracks: Track[]) => void;
  setDownloaded: (download: DownloadedTrack) => void;
  removeDownload: (slug: string) => void;
  setDownloading: (slug: string, active: boolean) => void;
  setLastPlayerSyncAt: (at: number) => void;
  setUiLanguage: (language: UiLanguage) => void;
  setQuranTranslation: (code: string) => void;
  setQuranReciter: (id: string) => void;
  setQuranFontSize: (size: number) => void;
  toggleQuranBookmark: (reference: string) => void;
  setQuranLastRead: (reference: string | null) => void;
  setQuranMemorise: (enabled: boolean) => void;
  openQuranReference: (surah: number, verse: number) => void;
  clearQuranOpenRequest: () => void;
  setTafsirSlug: (slug: string | null) => void;
  setKhatamPlan: (plan: KhatamPlan | null) => void;
  setKhatamReadingSession: (session: { startId: number; surah: number; planCreatedAt: number } | null) => void;
  setPrayerPlaceId: (id: string) => void;
  setPrayerMethod: (method: string) => void;
  setPrayerMadhab: (madhab: string) => void;
  setPrayerCustom: (custom: { latitude: number; longitude: number; label: string } | null) => void;
  setPrayerAlerts: (enabled: boolean) => void;
  setDhikrPreset: (id: string, target: number) => void;
  incrementDhikr: () => void;
  decrementDhikr: () => void;
  resetDhikr: () => void;
  restartDhikr: () => void;
  addLocalReminder: (reminder: Omit<LocalReminder, "id">) => void;
  updateLocalReminder: (id: string, patch: Partial<LocalReminder>) => void;
  removeLocalReminder: (id: string) => void;
  setTracks: (tracks: Track[]) => void;
  setFolders: (folders: string[]) => void;
  addAddedFiles: (paths: string[]) => void;
  setAddedFiles: (paths: string[]) => void;
  /** Remove an indexed folder from the library (files on disk stay).
   *  Favorites, playlists, recents, play counts and listening time are kept
   *  via persisted track snapshots and reappear when the folder returns. */
  removeFolder: (path: string) => void;
  /** Remove individual audio tracks (imported files, folder tracks, or online items) from the library. */
  removeTracksFromLibrary: (ids: string[]) => number;
  /** Restore any previously excluded individual file paths so folder rescans include them again. */
  restoreExcludedPaths: () => void;
  /** Update playback progress from the audio engine, accumulating real listening time and debounced play counts. */
  recordPlaybackProgress: (elapsedFloat: number, isSeek?: boolean) => void;
  setLibraryLoading: (loading: boolean) => void;
  setLibraryError: (error: string | null) => void;
  play: (id: string, context?: readonly string[]) => void;
  playQueued: (id: string) => void;
  toggle: () => void;
  next: () => void;
  previous: () => void;
  tick: () => void;
  toggleFavorite: (id: string) => void;
  toggleSidebar: () => void;
  setTheme: (theme: ThemeId) => void;
  setAccent: (accent: string) => void;
  setSurfaceMaterial: (material: SurfaceMaterial) => void;
  setAppearanceMode: (mode: AppearanceMode) => void;
  setPowerMode: (mode: PowerMode) => void;
  setEqualizer: (bands: number[]) => void;
  setEqualizerPreset: (name: string, bands: number[]) => void;
  setEqualizerEnabled: (enabled: boolean) => void;
  setAudioEffectPreset: (preset: Exclude<EffectPreset, "custom">) => void;
  setAudioEffectLevel: (key: keyof EffectLevels, value: number) => void;
  setVisualizerQuality: (quality: VisualizerQuality) => void;
  setVisualizerFps: (fps: VisualizerFps) => void;
  toggleZenMode: () => void;
  setMiniPlayer: (open: boolean) => void;
  toggleMiniPlayer: () => void;
  setExpanded: (open: boolean) => void;
  setQueueOpen: (open: boolean) => void;
  setLyricsOpen: (open: boolean) => void;
  setQuery: (query: string) => void;
  setVolume: (volume: number) => void;
  setSpeed: (speed: number) => void;
  toggleShuffle: () => void;
  cycleRepeat: () => void;
  setViz: (viz: string) => void;
  enqueue: (id: string) => void;
  /** Insert after the current track in the queue (like "Add next"). */
  playNext: (id: string) => void;
  /** Bulk favourite/unfavourite for the multi-selection. */
  setFavoriteMany: (ids: string[], favorite: boolean) => void;
  toggleSelect: (id: string) => void;
  selectRangeTo: (orderedIds: string[], id: string) => void;
  selectAllIds: (ids: string[]) => void;
  clearSelection: () => void;
  setPageIntent: (intent: { kind: "album" | "reciter"; value: string } | null) => void;
  removeQueued: (id: string) => void;
  removeManyFromQueue: (ids: string[]) => void;
  moveInQueue: (fromIndex: number, toIndex: number) => void;
  shuffleQueue: () => void;
  clearQueue: () => void;
  createPlaylist: (name: string) => void;
  addToPlaylist: (playlistId: string, trackId: string) => void;
  renamePlaylist: (playlistId: string, name: string) => void;
  removePlaylist: (playlistId: string) => void;
  removeFromPlaylist: (playlistId: string, trackId: string) => void;
  setSleepTimer: (timer: SleepTimer) => void;
  clearSleepTimer: () => void;
  setCrossfade: (crossfade: Crossfade) => void;
  savePosition: (id: string, seconds: number) => void;
  restorePosition: (id: string) => void;
  clearPosition: (id: string) => void;
  saveQueueSnapshot: (name: string) => void;
  loadQueueSnapshot: (at: number) => void;
  deleteQueueSnapshot: (at: number) => void;
};
/**
 * Write-coalescing localStorage for the persisted player store.
 *
 * The store `set()`s once per second during playback (elapsed, positions,
 * listeningSeconds) and the partialized state includes larger collections
 * (addedFiles, downloads, queueSnapshots...). Serializing and writing that
 * on every set wastes CPU and disk on low-end machines. Writes are
 * therefore debounced to at most one flush per 1.5s — state is identical
 * within that window for practical purposes — and flushed synchronously on
 * pagehide/beforeunload so nothing is lost on quit.
 */
let flushStorageNow: () => void = () => {};
export function flushPersistedPlayerState() {
  flushStorageNow();
}

const debouncedStorage = (() => {
  let timer: ReturnType<typeof setTimeout> | null = null;
  let pending: [string, string] | null = null;
  let lastCurrentId = "";
  const flush = () => {
    if (timer) {
      clearTimeout(timer);
      timer = null;
    }
    if (!pending) return;
    const [name, value] = pending;
    pending = null;
    try {
      window.localStorage.setItem(name, value);
    } catch {
      /* storage full or unavailable — the in-memory state still works */
    }
  };
  flushStorageNow = flush;
  if (typeof window !== "undefined") {
    window.addEventListener("pagehide", flush);
    window.addEventListener("beforeunload", flush);
    window.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "hidden") flush();
    });
  }
  return {
    getItem: (name: string) => {
      try {
        return window.localStorage.getItem(name);
      } catch {
        return null;
      }
    },
    setItem: (name: string, value: string) => {
      pending = [name, value];
      // If currentId changed, flush synchronously so quitting right after
      // starting a track never loses the new track.
      const m = /"currentId":"([^"]*)"/.exec(value);
      const cid = m ? m[1]! : "";
      if (cid !== lastCurrentId) {
        lastCurrentId = cid;
        flush();
        return;
      }
      if (timer) return;
      timer = setTimeout(flush, 1000);
    },
    removeItem: (name: string) => {
      pending = null;
      if (timer) {
        clearTimeout(timer);
        timer = null;
      }
      try {
        window.localStorage.removeItem(name);
      } catch {
        /* ignore */
      }
    },
  };
})();

const initialTracks: Track[] = libraryTracks;
const initialSnapshots = () => {
  const out: Record<string, TrackSnapshot> = {};
  for (const track of initialTracks) out[track.id] = snapshotOf(track);
  return out;
};
/** Merge fresh snapshots in; existing keys are overwritten with newer data. */
const withSnapshots = (
  snapshots: Record<string, TrackSnapshot>,
  list: Track[],
): Record<string, TrackSnapshot> => {
  if (!list.length) return snapshots;
  const next = { ...snapshots };
  for (const track of list) next[track.id] = snapshotOf(track);
  return next;
};
replaceTracks([]);
const initialQueue = initialTracks.map((track) => track.id);

const normPath = (p?: string | null) =>
  (p ?? "").replace(/\\/g, "/").replace(/\/+$/, "").toLowerCase();

// Per-session listening tracking to prevent rapid clicking from inflating playCounts
// while accurately accumulating real listening seconds.
let activeListenSessionTrackId = "";
let activeListenSessionSeconds = 0;
let activeListenSessionCounted = false;
const lastPlayCountedAtByTrack: Record<string, number> = {};

const resetListenSession = (trackId: string) => {
  activeListenSessionTrackId = trackId;
  activeListenSessionSeconds = 0;
  activeListenSessionCounted = false;
};

const initialGraphicsMode = isNativeDesktop ? detectGraphicsProfile() : "balanced";

export const usePlayer = create<Store>()(
  persist(
    (set, get) => ({
      page: "home",
      tracks: initialTracks,
      trackSnapshots: initialSnapshots(),
      folders: [],
      addedFiles: [],
      excludedPaths: [],
      libraryLoading: false,
      libraryError: null,
      currentId: initialTracks[0]?.id ?? "",
      playing: false,
      elapsed: 0,
      elapsedFloat: 0,
      buffered: 0,
      queue: initialQueue,
      favorites: [],
      recentIds: [],
      playCounts: {},
      theme: "watermelon",
      accent: "#ff7182",
      surfaceMaterial: "acrylic",
      appearanceMode: "system",
      powerMode: initialGraphicsMode,
      equalizer: [0, 0, 0, 0, 0],
      equalizerPreset: "Flat",
      equalizerEnabled: true,
      audioEffects: { ...FLAT_EFFECTS },
      audioEffectPreset: "off",
      audioProcessing: "idle",
      visualizerQuality: initialGraphicsMode === "performance" ? "high" : "balanced",
      visualizerFps: "auto",
      zenMode: false,
      miniPlayer: false,
      sidebarCollapsed: false,
      expanded: false,
      queueOpen: false,
      lyricsOpen: false,
      query: "",
      volume: 72,
      speed: 1,
      selection: [],
      selectionAnchor: null,
      pageIntent: null,
      shuffle: false,
      repeatMode: "off",
      viz: "Spectrum",
      playlists: [],
      listeningSeconds: {},
      positions: {},
      sleepTimer: { kind: "off" },
      crossfade: { enabled: false, seconds: 4 },
      queueSnapshots: [],
      apiBaseUrl: DEFAULT_API_BASE,
      signedInEmail: null,
      accountName: "",
      accountAvatar: null,
      unreadNotifications: 0,
      downloads: {},
      syncedDownloadRefs: [],
      downloadingSlugs: [],
      lastPlayerSyncAt: 0,
      uiLanguage: "en",
      quranTranslation: "en",
      quranReciter: "ar.alafasy",
      quranFontSize: 30,
      quranBookmarks: [],
      quranLastRead: null,
      quranMemorise: false,
      quranOpenRequest: null,
      tafsirSlug: null,
      khatamPlan: null,
      khatamReadingSession: null,
      prayerPlaceId: "kanpur",
      prayerMethod: "MuslimWorldLeague",
      prayerMadhab: "hanafi",
      prayerCustom: null,
      prayerAlerts: true,
      dhikrCounts: {},
      dhikrCompleted: [],
      dhikrPresetId: "subhanallah",
      dhikrTarget: 33,
      localReminders: [],
      setPage: (page) => set({ page, query: "", selection: [], selectionAnchor: null }),
      setTracks: (next) => {
        // Local scans replace local tracks but keep online, downloaded,
        // and active/queued snapshot-revived recordings so the mini player
        // never goes blank after a folder scan on startup.
        const prev = get();
        const excludedSet = new Set(prev.excludedPaths.map(normPath));
        const isExcluded = (t: Track) =>
          isOfflineTrack(t) && (excludedSet.has(normPath(t.id)) || (t.path ? excludedSet.has(normPath(t.path)) : false));
        const filteredNext = next.filter((t) => !isExcluded(t));
        const keepIds = new Set([
          ...(prev.currentId ? [prev.currentId] : []),
          ...prev.queue,
        ]);
        const extras = prev.tracks.filter(
          (track) =>
            !isExcluded(track) &&
            (track.source === "online" ||
              track.source === "download" ||
              keepIds.has(track.id)) &&
            !filteredNext.some((item) => item.id === track.id),
        );
        const merged = [...filteredNext, ...extras];
        replaceTracks(merged);
        const snapshots = withSnapshots(get().trackSnapshots, merged);
        const existingQueue = get().queue.filter((id) =>
          merged.some((track) => track.id === id),
        );
        set({
          tracks: merged,
          trackSnapshots: snapshots,
          libraryLoading: false,
          libraryError: null,
          queue: existingQueue,
          currentId: merged.some((track) => track.id === get().currentId)
            ? get().currentId
            : "",
        });
      },
      setFolders: (folders) => set({ folders }),
      addAddedFiles: (paths) =>
        set((state) => {
          const incomingNorm = new Set(paths.map(normPath));
          return {
            addedFiles: [...new Set([...state.addedFiles, ...paths])],
            // Re-adding a file explicitly un-excludes it.
            excludedPaths: state.excludedPaths.filter((p) => !incomingNorm.has(normPath(p))),
          };
        }),
      setAddedFiles: (paths) => set({ addedFiles: [...new Set(paths)] }),
      removeTracksFromLibrary: (ids) => {
        const state = get();
        const requestedIds = new Set(ids);
        const toRemove = state.tracks.filter((t) => requestedIds.has(t.id) && isOfflineTrack(t));
        if (toRemove.length === 0) return 0;
        const targetIds = new Set(toRemove.map((track) => track.id));
        const removedPathNorms = new Set<string>();
        const newExclusions = new Set(state.excludedPaths);
        for (const t of toRemove) {
          newExclusions.add(t.id);
          if (t.path) {
            newExclusions.add(t.path);
            removedPathNorms.add(normPath(t.path));
          }
          removedPathNorms.add(normPath(t.id));
        }
        const remainingTracks = state.tracks.filter((t) => !targetIds.has(t.id));
        const remainingQueue = state.queue.filter((id) => !targetIds.has(id));
        const remainingSelection = state.selection.filter((id) => !targetIds.has(id));
        const remainingAddedFiles = state.addedFiles.filter(
          (p) => !removedPathNorms.has(normPath(p)),
        );
        replaceTracks(remainingTracks);
        const wasCurrent = targetIds.has(state.currentId);
        const nextCurrentId = wasCurrent
          ? (remainingQueue[0] ?? remainingTracks[0]?.id ?? "")
          : state.currentId;
        if (wasCurrent) {
          resetListenSession(nextCurrentId);
        }
        set({
          tracks: remainingTracks,
          queue: remainingQueue,
          selection: remainingSelection,
          selectionAnchor: null,
          addedFiles: remainingAddedFiles,
          excludedPaths: [...newExclusions],
          ...(wasCurrent
            ? {
                currentId: nextCurrentId,
                playing: false,
                elapsed: 0,
                elapsedFloat: 0,
                buffered: 0,
              }
            : {}),
        });
        return toRemove.length;
      },
      restoreExcludedPaths: () => set({ excludedPaths: [] }),
      recordPlaybackProgress: (elapsedFloat, isSeek = false) => {
        const s = get();
        const safeFloat = Math.max(0, Number.isFinite(elapsedFloat) ? elapsedFloat : 0);
        const whole = Math.max(0, Math.floor(safeFloat));
        if (isSeek) {
          set({ elapsed: whole, elapsedFloat: safeFloat });
          return;
        }
        if (s.elapsed === whole) return;
        const id = s.currentId;
        if (!id || !s.playing) {
          set({ elapsed: whole, elapsedFloat: safeFloat });
          return;
        }
        if (activeListenSessionTrackId !== id) {
          resetListenSession(id);
        }
        const delta = whole - s.elapsed;
        const validDelta = delta > 0 && delta <= 4 ? delta : 0;
        let nextListeningSeconds = s.listeningSeconds;
        let nextPlayCounts = s.playCounts;
        if (validDelta > 0) {
          activeListenSessionSeconds += validDelta;
          nextListeningSeconds = {
            ...s.listeningSeconds,
            [id]: (s.listeningSeconds[id] ?? 0) + validDelta,
          };
          const trackObj = s.tracks.find((t) => t.id === id);
          const minRequired =
            trackObj && trackObj.duration > 0 && trackObj.duration < 20
              ? Math.max(2, Math.floor(trackObj.duration * 0.25))
              : 5;
          const now = Date.now();
          const lastCountedAt = lastPlayCountedAtByTrack[id] ?? 0;
          if (
            !activeListenSessionCounted &&
            activeListenSessionSeconds >= minRequired &&
            now - lastCountedAt >= 8000
          ) {
            activeListenSessionCounted = true;
            lastPlayCountedAtByTrack[id] = now;
            nextPlayCounts = {
              ...s.playCounts,
              [id]: (s.playCounts[id] ?? 0) + 1,
            };
          }
        }
        set({
          elapsed: whole,
          elapsedFloat: safeFloat,
          listeningSeconds: nextListeningSeconds,
          playCounts: nextPlayCounts,
        });
      },
      removeFolder: (path) => {
        const normalize = (value: string) => value.replace(/\\/g, "/").replace(/\/+$/, "");
        const esc = normalize(path);
        const windows = /^[a-zA-Z]:/i.test(esc);
        const belongs = (file?: string) => {
          if (!file) return false;
          const candidate = normalize(file);
          if (windows) return candidate.toLowerCase().startsWith(`${esc.toLowerCase()}/`);
          return candidate.startsWith(`${esc}/`);
        };
        set((state) => {
          const removedIds = new Set(
            state.tracks.filter((track) => belongs(track.path)).map((track) => track.id),
          );
          const wasCurrent = removedIds.has(state.currentId);
          return {
            folders: state.folders.filter((folder) => folder !== path),
            tracks: state.tracks.filter((track) => !removedIds.has(track.id)),
            queue: state.queue.filter((id) => !removedIds.has(id)),
            // Deliberately untouched: favorites, playlists, recentIds,
            // playCounts, listeningSeconds — they persist across
            // folder removal and come back to life if the folder returns.
            ...(wasCurrent
              ? { currentId: "", playing: false, elapsed: 0, elapsedFloat: 0, buffered: 0 }
              : {}),
          };
        });
      },
      setLibraryLoading: (libraryLoading) => set({ libraryLoading }),
      setLibraryError: (libraryError) =>
        set({ libraryError, libraryLoading: false }),
      play: (id, context) => {
        const state = get();
        if (!state.tracks.some((item) => item.id === id)) {
          if (typeof window !== "undefined") {
            window.dispatchEvent(
              new CustomEvent("nasheed-toast", {
                detail: "That recording isn't in your library anymore — re-add its folder to play it.",
              }),
            );
          }
          return;
        }
        resetListenSession(id);
        const trackObj = state.tracks.find((item) => item.id === id);
        set({
          currentId: id,
          playing: true,
          ...(trackObj
            ? {
                trackSnapshots: {
                  ...state.trackSnapshots,
                  [id]: snapshotOf(trackObj),
                },
              }
            : {}),
          elapsed: 0,
          elapsedFloat: 0,
          positions: {},
          queue: playbackQueue(id, context?.filter((item) => state.tracks.some((track) => track.id === item))),
          recentIds: [
            id,
            ...state.recentIds.filter((item) => item !== id),
          ].slice(0, 100),
        });
      },
      playQueued: (id) => {
        const state = get();
        if (state.queue.includes(id)) state.play(id, state.queue);
      },
      toggle: () => {
        const state = get();
        if (!state.currentId) {
          const first = state.tracks[0];
          if (first) state.play(first.id);
          return;
        }
        set((current) => ({ playing: !current.playing }));
      },
      next: () => {
        const state = get();
        const q = state.queue.filter((id) =>
          state.tracks.some((track) => track.id === id),
        );
        if (!q.length) {
          set({ playing: false });
          return;
        }
        const i = q.indexOf(state.currentId);
        if (i >= q.length - 1 && state.repeatMode === "off") {
          set({ playing: false, elapsed: 0, elapsedFloat: 0, buffered: 0, positions: {} });
          return;
        }
        const nextIndex =
          state.shuffle && q.length > 1
            ? Math.floor(Math.random() * q.length)
            : (i + 1 + q.length) % q.length;
        const nextId = q[nextIndex]!;
        resetListenSession(nextId);
        set({
          currentId: nextId,
          elapsed: 0,
          elapsedFloat: 0,
          positions: {},
          playing: true,
          recentIds: [
            nextId,
            ...state.recentIds.filter((item) => item !== nextId),
          ].slice(0, 100),
        });
      },
      previous: () => {
        const state = get();
        const q = state.queue.filter((id) =>
          state.tracks.some((track) => track.id === id),
        );
        if (!q.length) {
          set({ playing: false });
          return;
        }
        const i = q.indexOf(state.currentId);
        const id = q[i < 0 ? q.length - 1 : (i - 1 + q.length) % q.length]!;
        resetListenSession(id);
        set({ currentId: id, elapsed: 0, elapsedFloat: 0, buffered: 0, positions: {}, playing: true });
      },
      tick: () => {
        const state = get();
        const current = state.tracks.find(
          (item) => item.id === state.currentId,
        );
        if (!current || !state.playing) return;
        if (state.elapsed >= current.duration) {
          if (state.repeatMode === "one") {
            resetListenSession(state.currentId);
            set({ elapsed: 0, elapsedFloat: 0 });
          } else {
            get().next();
          }
          return;
        }
        // advance by playback rate so the preview respects 0.25x–2x speeds
        const nextElapsed = state.elapsed + (state.speed || 1);
        get().recordPlaybackProgress(nextElapsed, false);
        set({
          buffered: Math.min(current.duration, nextElapsed + 25),
        });
      },
      toggleFavorite: (id) => {
        const state = get();
        const track = state.tracks.find((item) => item.id === id);
        const favorite = !state.favorites.includes(id);
        set({
          favorites: favorite
            ? [...state.favorites, id]
            : state.favorites.filter((item) => item !== id),
        });
        if (track?.onlineId && state.signedInEmail) {
          void setServerFavorite(track.onlineId, favorite).catch(() => undefined);
        }
      },
      toggleSidebar: () =>
        set((state) => ({ sidebarCollapsed: !state.sidebarCollapsed })),
      setTheme: (theme) => set({ theme, accent: themeAccent(theme) }),
      setAccent: (accent) => set({ accent }),
      setSurfaceMaterial: (surfaceMaterial) => set({ surfaceMaterial }),
      setAppearanceMode: (appearanceMode) => set({ appearanceMode }),
      setPowerMode: (powerMode) => set({ powerMode }),
      setEqualizer: (equalizer) =>
        set({ equalizer, equalizerPreset: "Custom" }),
      setEqualizerPreset: (equalizerPreset, equalizer) =>
        set({ equalizerPreset, equalizer }),
      setEqualizerEnabled: (equalizerEnabled) => set({ equalizerEnabled }),
      setAudioEffectPreset: (preset) => {
        const selected = EFFECT_PRESETS.find((item) => item.id === preset);
        if (selected) set({ audioEffectPreset: preset, audioEffects: { ...selected.levels }, ...(selected.speed === undefined ? {} : { speed: selected.speed }) });
      },
      setAudioEffectLevel: (key, value) => set((state) => ({ audioEffectPreset: "custom", audioEffects: normalizeEffects({ ...state.audioEffects, [key]: value }) })),
      setVisualizerQuality: (visualizerQuality) => set({ visualizerQuality }),
      setVisualizerFps: (visualizerFps) => set({ visualizerFps }),
      toggleZenMode: () => set((state) => ({ zenMode: !state.zenMode })),
      setMiniPlayer: (miniPlayer) => set({ miniPlayer }),
      toggleMiniPlayer: () => set((state) => ({ miniPlayer: !state.miniPlayer })),
      setExpanded: (expanded) => set({ expanded }),
      setQueueOpen: (queueOpen) => set({ queueOpen }),
      setLyricsOpen: (lyricsOpen) => set({ lyricsOpen }),
      setQuery: (query) => set({ query }),
      setVolume: (volume) =>
        set({
          volume: Math.round(Math.max(0, Math.min(100, Number.isFinite(volume) ? volume : 0))),
        }),
      setSpeed: (speed) => set({ speed }),
      toggleShuffle: () => set((state) => ({ shuffle: !state.shuffle })),
      cycleRepeat: () =>
        set((state) => ({
          repeatMode:
            state.repeatMode === "off"
              ? "all"
              : state.repeatMode === "all"
                ? "one"
                : "off",
        })),
      setViz: (viz) => set({ viz: normalizeVisualizerMode(viz) }),
      enqueue: (id) => {
        const state = get();
        if (!state.tracks.some((item) => item.id === id)) {
          if (typeof window !== "undefined") {
            window.dispatchEvent(
              new CustomEvent("nasheed-toast", {
                detail: "That recording isn't in your library anymore — re-add its folder to play it.",
              }),
            );
          }
          return;
        }
        set((state) => ({
          queue: state.queue.includes(id) ? state.queue : [...state.queue, id],
        }));
      },
      playNext: (id) =>
        set((state) => {
          if (!state.tracks.some((item) => item.id === id)) return state;
          const q = state.queue.filter((item) => item !== id);
          const cur = q.indexOf(state.currentId);
          const insertAt = cur < 0 ? 0 : cur + 1;
          q.splice(insertAt, 0, id);
          return { queue: q };
        }),
      setFavoriteMany: (ids, favorite) =>
        set((state) => ({
          favorites: favorite
            ? [...new Set([...state.favorites, ...ids])]
            : state.favorites.filter((id) => !ids.includes(id)),
        })),
      toggleSelect: (id) =>
        set((state) => ({
          selection: state.selection.includes(id)
            ? state.selection.filter((item) => item !== id)
            : [...state.selection, id],
          selectionAnchor: id,
        })),
      selectRangeTo: (orderedIds, id) =>
        set((state) => {
          const anchor =
            state.selectionAnchor && orderedIds.includes(state.selectionAnchor)
              ? state.selectionAnchor
              : orderedIds[0];
          const a = orderedIds.indexOf(anchor);
          const b = orderedIds.indexOf(id);
          const [from, to] = a <= b ? [a, b] : [b, a];
          return { selection: orderedIds.slice(from, to + 1) };
        }),
      selectAllIds: (ids) => set({ selection: [...new Set(ids)] }),
      clearSelection: () => set({ selection: [], selectionAnchor: null }),
      setPageIntent: (pageIntent) => set({ pageIntent }),
      removeQueued: (id) =>
        set((state) => ({ queue: state.queue.filter((item) => item !== id) })),
      removeManyFromQueue: (ids) => {
        const drop = new Set(ids);
        set((state) => ({ queue: state.queue.filter((item) => !drop.has(item)) }));
      },
      moveInQueue: (fromIndex, toIndex) =>
        set((state) => {
          if (
            fromIndex < 0 ||
            toIndex < 0 ||
            fromIndex >= state.queue.length ||
            toIndex >= state.queue.length ||
            fromIndex === toIndex
          ) {
            return state;
          }
          const next = [...state.queue];
          const [moved] = next.splice(fromIndex, 1);
          if (moved !== undefined) next.splice(toIndex, 0, moved);
          return { queue: next };
        }),
      shuffleQueue: () =>
        set((state) => {
          if (state.queue.length <= 2) return state;
          const cur = state.currentId;
          const rest = state.queue.filter((id) => id !== cur);
          for (let i = rest.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [rest[i], rest[j]] = [rest[j]!, rest[i]!];
          }
          return { queue: cur && state.queue.includes(cur) ? [cur, ...rest] : rest };
        }),
      clearQueue: () => set({ queue: [] }),
      createPlaylist: (name) =>
        set((state) => ({
          playlists: [
            ...state.playlists,
            { id: crypto.randomUUID(), name, ids: [] },
          ],
        })),
      addToPlaylist: (playlistId, trackId) =>
        set((state) => ({
          playlists: state.playlists.map((p) =>
            p.id === playlistId && !p.ids.includes(trackId)
              ? { ...p, ids: [...p.ids, trackId] }
              : p,
          ),
        })),
      renamePlaylist: (playlistId, name) =>
        set((state) => ({
          playlists: state.playlists.map((p) =>
            p.id === playlistId ? { ...p, name } : p,
          ),
        })),
      removePlaylist: (playlistId) =>
        set((state) => ({
          playlists: state.playlists.filter((p) => p.id !== playlistId),
        })),
      removeFromPlaylist: (playlistId, trackId) =>
        set((state) => ({
          playlists: state.playlists.map((p) =>
            p.id === playlistId
              ? { ...p, ids: p.ids.filter((id) => id !== trackId) }
              : p,
          ),
        })),
      setSleepTimer: (sleepTimer) => set({ sleepTimer }),
      clearSleepTimer: () => set({ sleepTimer: { kind: "off" } }),
      setCrossfade: (crossfade) => set({ crossfade }),
      savePosition: (_id, _seconds) => set({ positions: {} }),
      restorePosition: (id) => {
        resetListenSession(id);
        set({ currentId: id, playing: true, elapsed: 0, elapsedFloat: 0, positions: {} });
      },
      clearPosition: (_id) => set({ positions: {} }),
      saveQueueSnapshot: (name) =>
        set((state) => ({
          queueSnapshots: [
            ...state.queueSnapshots,
            { name, ids: [...state.queue], at: Date.now() },
          ],
        })),
      loadQueueSnapshot: (at) =>
        set((state) => ({
          queue:
            state.queueSnapshots.find((s) => s.at === at)?.ids ??
            state.queue,
        })),
      deleteQueueSnapshot: (at) =>
        set((state) => ({
          queueSnapshots: state.queueSnapshots.filter((s) => s.at !== at),
        })),
      setApiBaseUrl: (apiBaseUrl) => {
        configureApiBase(apiBaseUrl);
        set({ apiBaseUrl });
      },
      setSignedIn: (signedInEmail) =>
        set((state) => signedInEmail && state.signedInEmail === signedInEmail
          ? { signedInEmail }
          : { signedInEmail, unreadNotifications: 0, accountName: "", accountAvatar: null, syncedDownloadRefs: [] }),
      setAccountName: (accountName) => set({ accountName }),
      setAccountAvatar: (accountAvatar) => set({ accountAvatar }),
      setUnreadNotifications: (unreadNotifications) => set({ unreadNotifications }),
      addOnlineTracks: (incoming) => {
        if (!incoming.length) return;
        const state = get();
        const excludedSet = new Set(state.excludedPaths.map(normPath));
        const byId = new Map(state.tracks.map((track) => [track.id, track]));
        let changed = false;
        for (const track of incoming) {
          if (isOfflineTrack(track) && excludedSet.has(normPath(track.id))) continue;
          const existing = byId.get(track.id);
          // A downloaded copy wins over the streaming entry for the same id.
          if (existing?.source === "download" && track.source === "online") continue;
          byId.set(track.id, { ...existing, ...track });
          changed = true;
        }
        if (!changed) return;
        const merged = [...byId.values()];
        replaceTracks(merged);
        const snapshots = withSnapshots(state.trackSnapshots, merged);
        set({ tracks: merged, trackSnapshots: snapshots });
      },
      setDownloaded: (download) =>
        set((state) => ({
          downloads: { ...state.downloads, [download.slug]: download },
          downloadingSlugs: state.downloadingSlugs.filter((s) => s !== download.slug),
        })),
      removeDownload: (slug) =>
        set((state) => {
          const downloads = { ...state.downloads };
          delete downloads[slug];
          return { downloads };
        }),
      setDownloading: (slug, active) =>
        set((state) => ({
          downloadingSlugs: active
            ? state.downloadingSlugs.includes(slug)
              ? state.downloadingSlugs
              : [...state.downloadingSlugs, slug]
            : state.downloadingSlugs.filter((s) => s !== slug),
        })),
      setLastPlayerSyncAt: (lastPlayerSyncAt) => set({ lastPlayerSyncAt }),
      setUiLanguage: (uiLanguage) => set({ uiLanguage }),
      setQuranTranslation: (quranTranslation) => set({ quranTranslation }),
      setQuranReciter: (quranReciter) => set({ quranReciter }),
      setQuranFontSize: (quranFontSize) => set({ quranFontSize }),
      toggleQuranBookmark: (reference) =>
        set((state) => ({
          quranBookmarks: state.quranBookmarks.includes(reference)
            ? state.quranBookmarks.filter((r) => r !== reference)
            : [...state.quranBookmarks, reference],
        })),
      setQuranLastRead: (quranLastRead) => set({ quranLastRead }),
      openQuranReference: (surah, verse) => set({ quranOpenRequest: { surah, verse }, page: "quran", query: "", selection: [], selectionAnchor: null }),
      clearQuranOpenRequest: () => set({ quranOpenRequest: null }),
      setQuranMemorise: (quranMemorise) => set({ quranMemorise }),
      setTafsirSlug: (tafsirSlug) => set({ tafsirSlug }),
      setKhatamPlan: (khatamPlan) => set((state) => ({ khatamPlan, khatamReadingSession: khatamPlan && state.khatamReadingSession?.planCreatedAt === khatamPlan.createdAt ? state.khatamReadingSession : null })),
      setKhatamReadingSession: (khatamReadingSession) => set({ khatamReadingSession }),
      setPrayerPlaceId: (prayerPlaceId) => set({ prayerPlaceId, prayerCustom: null }),
      setPrayerMethod: (prayerMethod) => set({ prayerMethod }),
      setPrayerMadhab: (prayerMadhab) => set({ prayerMadhab }),
      setPrayerCustom: (prayerCustom) => set({ prayerCustom }),
      setPrayerAlerts: (prayerAlerts) => set({ prayerAlerts }),
      setDhikrPreset: (id, target) => set((state) => {
        const cycle = changeDhikrTarget({ presetId: state.dhikrPresetId, target: state.dhikrTarget, counts: state.dhikrCounts, completed: state.dhikrCompleted }, dhikrPresets.map((p) => p.id), target);
        return { dhikrTarget: target, dhikrCompleted: cycle.completed, dhikrPresetId: cycle.completed.includes(id) ? cycle.presetId : id };
      }),
      incrementDhikr: () => set((state) => {
        const cycle = countDhikr({ presetId: state.dhikrPresetId, target: state.dhikrTarget, counts: state.dhikrCounts, completed: state.dhikrCompleted }, dhikrPresets.map((p) => p.id));
        return { dhikrCounts: cycle.counts, dhikrCompleted: cycle.completed, dhikrPresetId: cycle.presetId };
      }),
      decrementDhikr: () => set((state) => ({
        dhikrCounts: { ...state.dhikrCounts, [state.dhikrPresetId]: Math.max(0, Math.min(state.dhikrTarget, state.dhikrCounts[state.dhikrPresetId] ?? 0) - 1) },
      })),
      resetDhikr: () => set((state) => ({ dhikrCounts: { ...state.dhikrCounts, [state.dhikrPresetId]: 0 } })),
      restartDhikr: () => set({ dhikrCounts: {}, dhikrCompleted: [], dhikrPresetId: dhikrPresets[0]!.id }),
      addLocalReminder: (reminder) =>
        set((state) => ({
          localReminders: [
            ...state.localReminders,
            { ...reminder, id: crypto.randomUUID() },
          ],
        })),
      updateLocalReminder: (id, patch) =>
        set((state) => ({
          localReminders: state.localReminders.map((r) => (r.id === id ? { ...r, ...patch } : r)),
        })),
      removeLocalReminder: (id) =>
        set((state) => ({
          localReminders: state.localReminders.filter((r) => r.id !== id),
        })),
    }),
    {
      name: "nasheedlibrary-ui-v1",
      version: 8,
      storage: createJSONStorage(() => debouncedStorage),
      merge: (persistedState, currentState) => {
        const merged = {
          ...currentState,
          ...(persistedState as Partial<Store>),
          // A countdown must not silently re-arm on the next launch.
          sleepTimer: { kind: "off" as const },
          audioProcessing: "idle" as const,
          audioEffects: normalizeEffects((persistedState as Partial<Store> | undefined)?.audioEffects),
          viz: normalizeVisualizerMode((persistedState as Partial<Store> | undefined)?.viz ?? currentState.viz),
          // Relaunch is always a paused, restored session — never autoplay.
          playing: false,
        };
        // Rebuild the queue/current track from persisted ids. Track metadata
        // for anything not currently loaded (online catalog streams, added
        // files whose folder was re-added, snapshots) is revived from the
        // persisted snapshots, so the mini player shows exactly where the
        // user left off instead of an empty shell.
        const persisted = persistedState as Partial<Store> | undefined;
        const existing = new Map(merged.tracks.map((track) => [track.id, track]));
        // Revive any downloaded tracks into the track table at startup so they
        // are available to the mini player before the Downloads page mounts.
        for (const dl of Object.values(merged.downloads ?? {})) {
          const dlId = `online:${dl.onlineId}`;
          if (!existing.has(dlId)) {
            const dlTrack: Track = {
              id: dlId,
              title: dl.title,
              reciter: dl.reciter,
              album: dl.album,
              duration: dl.duration,
              palette: "emerald",
              mark: "DL",
              source: "download",
              path: dl.path,
              onlineId: dl.onlineId,
              slug: dl.slug,
            };
            existing.set(dlId, dlTrack);
            merged.tracks = [...merged.tracks, dlTrack];
          }
        }
        const rawQueue = Array.isArray(persisted?.queue) ? persisted!.queue! : [];
        const savedCurrent = typeof persisted?.currentId === "string" ? persisted.currentId : "";
        const excludedSet = new Set((merged.excludedPaths ?? []).map(normPath));
        const isTrackExcluded = (t: Track) =>
          excludedSet.has(normPath(t.id)) || (t.path ? excludedSet.has(normPath(t.path)) : false);
        merged.tracks = merged.tracks.filter((t) => !isTrackExcluded(t));
        const existingFiltered = new Map(merged.tracks.map((track) => [track.id, track]));
        const candidateIds = Array.from(
          new Set([...(savedCurrent ? [savedCurrent] : []), ...rawQueue]),
        ).filter((id) => !excludedSet.has(normPath(id)));
        if (candidateIds.length > 0) {
          const revived: Track[] = [];
          for (const id of candidateIds) {
            if (existingFiltered.has(id)) continue;
            const snap = merged.trackSnapshots?.[id];
            if (snap) {
              const track = snapshotToTrack(snap);
              if (!isTrackExcluded(track)) {
                existingFiltered.set(id, track);
                revived.push(track);
              }
            }
          }
          if (revived.length) merged.tracks = [...merged.tracks, ...revived];
          const queueIds = rawQueue.filter((id) => existingFiltered.has(id));
          if (savedCurrent && existingFiltered.has(savedCurrent) && !queueIds.includes(savedCurrent)) {
            queueIds.unshift(savedCurrent);
          }
          if (queueIds.length > 0) merged.queue = queueIds;
          merged.currentId =
            savedCurrent && existingFiltered.has(savedCurrent)
              ? savedCurrent
              : (queueIds[0] ?? currentState.currentId);
          // Only persist/restore the single active track's position in the bottom player
          const rawElapsed = Number(persisted?.elapsed ?? 0);
          merged.elapsed =
            savedCurrent && merged.currentId === savedCurrent
              ? Math.max(0, Math.floor(Number.isFinite(rawElapsed) ? rawElapsed : 0))
              : 0;
          merged.elapsedFloat = merged.elapsed;
        }
        // Never keep per-track resume positions across all tracks
        merged.positions = {};
        // Ensure volume is an integer 0..100
        merged.volume = Math.round(
          Math.max(0, Math.min(100, Number.isFinite(merged.volume) ? merged.volume : 72)),
        );
        // Older installs may contain estimated listening time; preserve it, but do not invent more.
        return merged;
      },
      migrate: (persistedState, version) => {
        const state = persistedState as Partial<Store>;
        if (version < 8) {
          // Discard the former fictional catalog preview from restored sessions.
          const isPreview = (id: string) => id === "__islamiclib_catalog_preview__" || id.startsWith("__islamiclib_catalog_preview__-");
          const withoutPreview = (ids: string[]) => ids.filter((id) => !isPreview(id));
          if (state.tracks) state.tracks = state.tracks.filter((track) => !isPreview(track.id));
          if (state.trackSnapshots) state.trackSnapshots = Object.fromEntries(Object.entries(state.trackSnapshots).filter(([id]) => !isPreview(id)));
          if (state.queue) state.queue = withoutPreview(state.queue);
          if (state.currentId && isPreview(state.currentId)) { state.currentId = ""; state.elapsed = 0; }
          if (state.favorites) state.favorites = withoutPreview(state.favorites);
          if (state.recentIds) state.recentIds = withoutPreview(state.recentIds);
          if (state.playlists) state.playlists = state.playlists.map((playlist) => ({ ...playlist, ids: withoutPreview(playlist.ids) }));
          if (state.playCounts) state.playCounts = Object.fromEntries(Object.entries(state.playCounts).filter(([id]) => !isPreview(id)));
          if (state.listeningSeconds) state.listeningSeconds = Object.fromEntries(Object.entries(state.listeningSeconds).filter(([id]) => !isPreview(id)));
          if (state.positions) state.positions = Object.fromEntries(Object.entries(state.positions).filter(([id]) => !isPreview(id)));
        }
        if (version < 6) {
          // v6 adds visualizerFps ("auto" matches the monitor refresh rate).
          if (state.visualizerFps === undefined) state.visualizerFps = "auto";
        }
        if (version < 7) {
          // Remove the built-in t1–t14 sample library and its demo listening
          // state while preserving every real local or catalog track.
          const isDefaultSampleId = (id: string) =>
            /^t(?:[1-9]|1[0-4])$/.test(id);
          const withoutSamples = (ids: string[]) =>
            ids.filter((id) => !isDefaultSampleId(id));
          if (state.tracks) {
            state.tracks = state.tracks.filter(
              (track) => !isDefaultSampleId(track.id),
            );
          }
          if (state.trackSnapshots) {
            state.trackSnapshots = Object.fromEntries(
              Object.entries(state.trackSnapshots).filter(([id]) => !isDefaultSampleId(id)),
            );
          }
          if (state.queue) state.queue = withoutSamples(state.queue);
          if (state.currentId && isDefaultSampleId(state.currentId)) {
            state.currentId = "";
            state.elapsed = 0;
          }
          if (state.favorites) state.favorites = withoutSamples(state.favorites);
          if (state.recentIds) state.recentIds = withoutSamples(state.recentIds);
          if (state.playCounts) {
            state.playCounts = Object.fromEntries(
              Object.entries(state.playCounts).filter(([id]) => !isDefaultSampleId(id)),
            );
          }
          if (state.listeningSeconds) {
            state.listeningSeconds = Object.fromEntries(
              Object.entries(state.listeningSeconds).filter(([id]) => !isDefaultSampleId(id)),
            );
          }
          if (state.positions) {
            state.positions = Object.fromEntries(
              Object.entries(state.positions).filter(([id]) => !isDefaultSampleId(id)),
            );
          }
          if (state.playlists) {
            state.playlists = state.playlists
              .filter((playlist) => playlist.id !== "p1" && playlist.id !== "p2")
              .map((playlist) => ({ ...playlist, ids: withoutSamples(playlist.ids) }));
          }
          if (state.queueSnapshots) {
            state.queueSnapshots = state.queueSnapshots
              .map((snapshot) => ({ ...snapshot, ids: withoutSamples(snapshot.ids) }))
              .filter((snapshot) => snapshot.ids.length > 0);
          }
        }
        if (version < 5) {
          // v5 adds online catalog/account, downloads, Qur'an, prayer, dhikr
          // and reminder preferences. Defaults come from the initial state.
          if (state.apiBaseUrl === undefined) state.apiBaseUrl = DEFAULT_API_BASE;
          if (state.addedFiles === undefined) state.addedFiles = [];
          if (state.signedInEmail === undefined) state.signedInEmail = null;
          if (state.accountName === undefined) state.accountName = "";
          if (state.accountAvatar === undefined) state.accountAvatar = null;
          if (state.unreadNotifications === undefined) state.unreadNotifications = 0;
          if (state.downloads === undefined) state.downloads = {};
          if (state.trackSnapshots === undefined) state.trackSnapshots = {};
          if (state.lastPlayerSyncAt === undefined) state.lastPlayerSyncAt = 0;
          if (state.uiLanguage === undefined) state.uiLanguage = "en";
          if (state.quranTranslation === undefined) state.quranTranslation = "en";
          if (state.quranReciter === undefined) state.quranReciter = "ar.alafasy";
          if (state.quranFontSize === undefined) state.quranFontSize = 30;
          if (state.quranBookmarks === undefined) state.quranBookmarks = [];
          if (state.quranLastRead === undefined) state.quranLastRead = null;
          if (state.quranMemorise === undefined) state.quranMemorise = false;
          if (state.tafsirSlug === undefined) state.tafsirSlug = null;
          if (state.khatamPlan === undefined) state.khatamPlan = null;
          if (state.prayerPlaceId === undefined) state.prayerPlaceId = "kanpur";
          if (state.prayerMethod === undefined) state.prayerMethod = "MuslimWorldLeague";
          if (state.prayerMadhab === undefined) state.prayerMadhab = "hanafi";
          if (state.prayerAlerts === undefined) state.prayerAlerts = true;
          if (state.prayerCustom === undefined) state.prayerCustom = null;
          if (state.dhikrCounts === undefined) state.dhikrCounts = {};
          if (state.dhikrPresetId === undefined) state.dhikrPresetId = "subhanallah";
          if (state.dhikrTarget === undefined) state.dhikrTarget = 33;
          if (state.localReminders === undefined) state.localReminders = [];
        }
        if (version < 4) {
          // v4 adds positions, listeningSeconds, sleepTimer, crossfade,
          // queueSnapshots. Default any missing fields.
          if (!state.positions) state.positions = {};
          if (!state.listeningSeconds) state.listeningSeconds = {};
          if (!state.sleepTimer) state.sleepTimer = { kind: "off" };
          if (!state.crossfade) state.crossfade = { enabled: false, seconds: 4 };
          if (!state.queueSnapshots) state.queueSnapshots = [];
        }
        if (version < 1 && state.theme === "midnight") {
          state.theme = "watermelon";
          if (state.accent === "#b8a6ff") state.accent = "#ff7182";
        }
        if (version < 2) {
          const isOldSampleId = (id: string) => /^t[1-8]$/.test(id);
          if (state.favorites)
            state.favorites = state.favorites.filter(
              (id) => !isOldSampleId(id),
            );
          if (state.recentIds)
            state.recentIds = state.recentIds.filter(
              (id) => !isOldSampleId(id),
            );
          if (state.playCounts)
            state.playCounts = Object.fromEntries(
              Object.entries(state.playCounts).filter(
                ([id]) => !isOldSampleId(id),
              ),
            );
          if (state.playlists)
            state.playlists = state.playlists
              .filter((playlist) => playlist.id !== "p1")
              .map((playlist) => ({
                ...playlist,
                ids: playlist.ids.filter((id) => !isOldSampleId(id)),
              }));
        }
        return state as Store;
      },
      partialize: (state) => ({
        favorites: state.favorites.filter((id) => !id.startsWith("browser-file:")),
        currentId: state.currentId.startsWith("browser-file:") ? "" : state.currentId,
        queue: state.queue.filter((id) => !id.startsWith("browser-file:")),
        elapsed: state.currentId.startsWith("browser-file:") ? 0 : state.elapsed,
        recentIds: state.recentIds.filter((id) => !id.startsWith("browser-file:")),
        playCounts: Object.fromEntries(Object.entries(state.playCounts).filter(([id]) => !id.startsWith("browser-file:"))),
        listeningSeconds: Object.fromEntries(Object.entries(state.listeningSeconds).filter(([id]) => !id.startsWith("browser-file:"))),
        folders: state.folders,
        trackSnapshots: Object.fromEntries(Object.entries(state.trackSnapshots).filter(([id]) => !id.startsWith("browser-file:"))),
        addedFiles: state.addedFiles,
        excludedPaths: state.excludedPaths.filter((path) => !path.startsWith("browser-file:") && !path.startsWith("blob:")),
        theme: state.theme,
        accent: state.accent,
        surfaceMaterial: state.surfaceMaterial,
        appearanceMode: state.appearanceMode,
        powerMode: state.powerMode,
        equalizer: state.equalizer,
        equalizerPreset: state.equalizerPreset,
        equalizerEnabled: state.equalizerEnabled,
        audioEffects: state.audioEffects,
        audioEffectPreset: state.audioEffectPreset,
        visualizerQuality: state.visualizerQuality,
        visualizerFps: state.visualizerFps,
        zenMode: state.zenMode,
        sidebarCollapsed: state.sidebarCollapsed,
        volume: Math.round(state.volume),
        speed: state.speed,
        shuffle: state.shuffle,
        repeatMode: state.repeatMode,
        viz: state.viz,
        playlists: state.playlists.map((playlist) => ({ ...playlist, ids: playlist.ids.filter((id) => !id.startsWith("browser-file:")) })),
        sleepTimer: state.sleepTimer,
        crossfade: state.crossfade,
        queueSnapshots: state.queueSnapshots.map((snapshot) => ({ ...snapshot, ids: snapshot.ids.filter((id) => !id.startsWith("browser-file:")) })).filter((snapshot) => snapshot.ids.length > 0),
        apiBaseUrl: state.apiBaseUrl,
        signedInEmail: state.signedInEmail,
        accountName: state.accountName,
        // Avatar blob URLs are session-scoped and must not survive a restart.
        unreadNotifications: state.unreadNotifications,
        downloads: state.downloads,
        lastPlayerSyncAt: state.lastPlayerSyncAt,
        uiLanguage: state.uiLanguage,
        quranTranslation: state.quranTranslation,
        quranReciter: state.quranReciter,
        quranFontSize: state.quranFontSize,
        quranBookmarks: state.quranBookmarks,
        quranLastRead: state.quranLastRead,
        quranMemorise: state.quranMemorise,
        tafsirSlug: state.tafsirSlug,
        khatamPlan: state.khatamPlan,
        khatamReadingSession: state.khatamReadingSession,
        prayerPlaceId: state.prayerPlaceId,
        prayerMethod: state.prayerMethod,
        prayerMadhab: state.prayerMadhab,
        prayerCustom: state.prayerCustom,
        prayerAlerts: state.prayerAlerts,
        dhikrCounts: state.dhikrCounts,
        dhikrCompleted: state.dhikrCompleted,
        dhikrPresetId: state.dhikrPresetId,
        dhikrTarget: state.dhikrTarget,
        localReminders: state.localReminders,
      }),
    },
  ),
);
