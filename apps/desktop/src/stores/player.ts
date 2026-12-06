import { create } from "zustand";
import { persist } from "zustand/middleware";
import type {
  AppearanceMode,
  Crossfade,
  PageId,
  QueueSnapshot,
  SleepTimer,
  SurfaceMaterial,
  ThemeId,
  Track,
  VisualizerQuality,
} from "../types";
import { tracks as libraryTracks, replaceTracks } from "../data/tracks";
import {
  seedFavorites,
  seedListeningSeconds,
  seedPlayCounts,
  seedPlaylists,
  seedPositions,
  seedRecentIds,
  seedTracks,
} from "../data/seed";

type Store = {
  page: PageId;
  tracks: Track[];
  folders: string[];
  libraryLoading: boolean;
  libraryError: string | null;
  currentId: string;
  playing: boolean;
  elapsed: number;
  queue: string[];
  favorites: string[];
  recentIds: string[];
  playCounts: Record<string, number>;
  theme: ThemeId;
  accent: string;
  surfaceMaterial: SurfaceMaterial;
  appearanceMode: AppearanceMode;
  equalizer: number[];
  equalizerPreset: string;
  visualizerQuality: VisualizerQuality;
  zenMode: boolean;
  sidebarCollapsed: boolean;
  expanded: boolean;
  queueOpen: boolean;
  lyricsOpen: boolean;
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
  setPage: (page: PageId) => void;
  setTracks: (tracks: Track[]) => void;
  setFolders: (folders: string[]) => void;
  setLibraryLoading: (loading: boolean) => void;
  setLibraryError: (error: string | null) => void;
  play: (id: string) => void;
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
  setEqualizer: (bands: number[]) => void;
  setEqualizerPreset: (name: string, bands: number[]) => void;
  setVisualizerQuality: (quality: VisualizerQuality) => void;
  toggleZenMode: () => void;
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
  removeQueued: (id: string) => void;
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
const initialTracks: Track[] = seedTracks.length ? seedTracks : libraryTracks;
replaceTracks([]);
const initialQueue = initialTracks.map((track) => track.id);
export const usePlayer = create<Store>()(
  persist(
    (set, get) => ({
      page: "home",
      tracks: initialTracks,
      folders: [],
      libraryLoading: false,
      libraryError: null,
      currentId: initialTracks[0]?.id ?? "",
      playing: false,
      elapsed: 0,
      queue: initialQueue,
      favorites: [...seedFavorites],
      recentIds: [...seedRecentIds],
      playCounts: { ...seedPlayCounts },
      theme: "watermelon",
      accent: "#ff7182",
      surfaceMaterial: "acrylic",
      appearanceMode: "system",
      equalizer: [0, 0, 0, 0, 0],
      equalizerPreset: "Flat",
      visualizerQuality: "balanced",
      zenMode: false,
      sidebarCollapsed: false,
      expanded: false,
      queueOpen: false,
      lyricsOpen: false,
      query: "",
      volume: 72,
      speed: 1,
      shuffle: false,
      repeatMode: "off",
      viz: "Spectrum",
      playlists: seedPlaylists.map((p) => ({ ...p, ids: [...p.ids] })),
      listeningSeconds: { ...seedListeningSeconds },
      positions: { ...seedPositions },
      sleepTimer: { kind: "off" },
      crossfade: { enabled: false, seconds: 4 },
      queueSnapshots: [],
      setPage: (page) => set({ page, query: "" }),
      setTracks: (next) => {
        replaceTracks(next);
        const existingQueue = get().queue.filter((id) =>
          next.some((track) => track.id === id),
        );
        set({
          tracks: next,
          libraryLoading: false,
          libraryError: null,
          queue: existingQueue.length
            ? existingQueue
            : next.map((track) => track.id),
          currentId: next.some((track) => track.id === get().currentId)
            ? get().currentId
            : "",
        });
      },
      setFolders: (folders) => set({ folders }),
      setLibraryLoading: (libraryLoading) => set({ libraryLoading }),
      setLibraryError: (libraryError) =>
        set({ libraryError, libraryLoading: false }),
      play: (id) => {
        const state = get();
        if (!state.tracks.some((item) => item.id === id)) return;
        const resume = state.positions[id] ?? 0;
        set({
          currentId: id,
          playing: true,
          elapsed: resume,
          queue: [id, ...state.queue.filter((item) => item !== id)],
          recentIds: [
            id,
            ...state.recentIds.filter((item) => item !== id),
          ].slice(0, 100),
          playCounts: {
            ...state.playCounts,
            [id]: (state.playCounts[id] ?? 0) + 1,
          },
        });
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
          set({ playing: false, elapsed: 0 });
          return;
        }
        const nextIndex =
          state.shuffle && q.length > 1
            ? Math.floor(Math.random() * q.length)
            : (i + 1 + q.length) % q.length;
        const nextId = q[nextIndex]!;
        set({
          currentId: nextId,
          elapsed: 0,
          playing: true,
          recentIds: [
            nextId,
            ...state.recentIds.filter((item) => item !== nextId),
          ].slice(0, 100),
          playCounts: {
            ...state.playCounts,
            [nextId]: (state.playCounts[nextId] ?? 0) + 1,
          },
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
        set({ currentId: id, elapsed: 0, playing: true });
      },
      tick: () => {
        const state = get();
        const current = state.tracks.find(
          (item) => item.id === state.currentId,
        );
        if (!current || !state.playing) return;
        if (state.elapsed >= current.duration) {
          if (state.repeatMode === "one") set({ elapsed: 0 });
          else get().next();
          return;
        }
        const nextElapsed = state.elapsed + 1;
        set((s) => ({
          elapsed: nextElapsed,
          listeningSeconds: {
            ...s.listeningSeconds,
            [state.currentId]: (s.listeningSeconds[state.currentId] ?? 0) + 1,
          },
          positions: {
            ...s.positions,
            [state.currentId]: nextElapsed,
          },
        }));
      },
      toggleFavorite: (id) =>
        set((state) => ({
          favorites: state.favorites.includes(id)
            ? state.favorites.filter((item) => item !== id)
            : [...state.favorites, id],
        })),
      toggleSidebar: () =>
        set((state) => ({ sidebarCollapsed: !state.sidebarCollapsed })),
      setTheme: (theme) => set({ theme }),
      setAccent: (accent) => set({ accent }),
      setSurfaceMaterial: (surfaceMaterial) => set({ surfaceMaterial }),
      setAppearanceMode: (appearanceMode) => set({ appearanceMode }),
      setEqualizer: (equalizer) =>
        set({ equalizer, equalizerPreset: "Custom" }),
      setEqualizerPreset: (equalizerPreset, equalizer) =>
        set({ equalizerPreset, equalizer }),
      setVisualizerQuality: (visualizerQuality) => set({ visualizerQuality }),
      toggleZenMode: () => set((state) => ({ zenMode: !state.zenMode })),
      setExpanded: (expanded) => set({ expanded }),
      setQueueOpen: (queueOpen) => set({ queueOpen }),
      setLyricsOpen: (lyricsOpen) => set({ lyricsOpen }),
      setQuery: (query) => set({ query }),
      setVolume: (volume) => set({ volume }),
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
      setViz: (viz) => set({ viz }),
      enqueue: (id) =>
        set((state) => ({
          queue: state.queue.includes(id) ? state.queue : [...state.queue, id],
        })),
      removeQueued: (id) =>
        set((state) => ({ queue: state.queue.filter((item) => item !== id) })),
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
      savePosition: (id, seconds) =>
        set((state) => ({
          positions: { ...state.positions, [id]: seconds },
        })),
      restorePosition: (id) =>
        set((state) => {
          const pos = state.positions[id] ?? 0;
          return { currentId: id, playing: true, elapsed: pos };
        }),
      clearPosition: (id) =>
        set((state) => {
          const positions = { ...state.positions };
          delete positions[id];
          return { positions };
        }),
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
    }),
    {
      name: "nasheedlibrary-ui-v1",
      version: 4,
      migrate: (persistedState, version) => {
        const state = persistedState as Partial<Store>;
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
        favorites: state.favorites,
        recentIds: state.recentIds,
        playCounts: state.playCounts,
        listeningSeconds: state.listeningSeconds,
        positions: state.positions,
        folders: state.folders,
        theme: state.theme,
        accent: state.accent,
        surfaceMaterial: state.surfaceMaterial,
        appearanceMode: state.appearanceMode,
        equalizer: state.equalizer,
        equalizerPreset: state.equalizerPreset,
        visualizerQuality: state.visualizerQuality,
        zenMode: state.zenMode,
        sidebarCollapsed: state.sidebarCollapsed,
        volume: state.volume,
        speed: state.speed,
        shuffle: state.shuffle,
        repeatMode: state.repeatMode,
        viz: state.viz,
        playlists: state.playlists,
        sleepTimer: state.sleepTimer,
        crossfade: state.crossfade,
        queueSnapshots: state.queueSnapshots,
      }),
    },
  ),
);
