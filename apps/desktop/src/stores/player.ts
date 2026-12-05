import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { PageId, ThemeId, Track } from "../types";
import { tracks, replaceTracks } from "../data/tracks";
import { isNativeDesktop } from "../services/adapters";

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
};
const initialTracks = isNativeDesktop ? [] : tracks;
if (isNativeDesktop) replaceTracks([]);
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
      favorites: isNativeDesktop ? [] : ["t3", "t5"],
      recentIds: [],
      playCounts: {},
      theme: "midnight",
      accent: "#b8a6ff",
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
      playlists: [
        { id: "p1", name: "Quiet evenings", ids: ["t1", "t4", "t7"] },
      ],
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
        set({
          currentId: id,
          playing: true,
          elapsed: 0,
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
        const current = get().tracks.find(
          (item) => item.id === get().currentId,
        );
        if (!current || !get().playing) return;
        if (get().elapsed >= current.duration) {
          if (get().repeatMode === "one") set({ elapsed: 0 });
          else get().next();
        } else set((state) => ({ elapsed: state.elapsed + 1 }));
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
    }),
    {
      name: "nasheedlibrary-ui-v1",
      partialize: (state) => ({
        favorites: state.favorites,
        recentIds: state.recentIds,
        playCounts: state.playCounts,
        folders: state.folders,
        theme: state.theme,
        accent: state.accent,
        sidebarCollapsed: state.sidebarCollapsed,
        volume: state.volume,
        speed: state.speed,
        shuffle: state.shuffle,
        repeatMode: state.repeatMode,
        viz: state.viz,
        playlists: state.playlists,
      }),
    },
  ),
);
