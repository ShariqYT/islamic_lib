import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { PageId, ThemeId } from '../types';
import { tracks } from '../data/tracks';

type Store = {
  page: PageId; currentId: string; playing: boolean; elapsed: number; queue: string[];
  favorites: string[]; theme: ThemeId; accent: string; sidebarCollapsed: boolean;
  expanded: boolean; queueOpen: boolean; lyricsOpen: boolean; query: string; volume: number;
  speed: number; viz: string; playlists: { id: string; name: string; ids: string[] }[];
  setPage: (page: PageId) => void; play: (id: string) => void; toggle: () => void; next: () => void;
  previous: () => void; tick: () => void; toggleFavorite: (id: string) => void; toggleSidebar: () => void;
  setTheme: (theme: ThemeId) => void; setAccent: (accent: string) => void; setExpanded: (open: boolean) => void;
  setQueueOpen: (open: boolean) => void; setLyricsOpen: (open: boolean) => void; setQuery: (query: string) => void;
  setVolume: (volume: number) => void; setSpeed: (speed: number) => void; setViz: (viz: string) => void;
  enqueue: (id: string) => void; removeQueued: (id: string) => void; clearQueue: () => void;
  createPlaylist: (name: string) => void; addToPlaylist: (playlistId: string, trackId: string) => void;
  renamePlaylist: (playlistId: string, name: string) => void; removePlaylist: (playlistId: string) => void;
  removeFromPlaylist: (playlistId: string, trackId: string) => void;
};
const initialQueue = tracks.map(track => track.id);
export const usePlayer = create<Store>()(persist((set, get) => ({
  page: 'home', currentId: 't1', playing: false, elapsed: 154, queue: initialQueue,
  favorites: ['t3', 't5'], theme: 'midnight', accent: '#b8a6ff', sidebarCollapsed: false,
  expanded: false, queueOpen: false, lyricsOpen: false, query: '', volume: 72, speed: 1,
  viz: 'Demo bars', playlists: [{ id: 'p1', name: 'Quiet evenings', ids: ['t1', 't4', 't7'] }],
  setPage: page => set({ page, query: '' }),
  play: id => set({ currentId: id, playing: true, elapsed: 0, queue: [id, ...get().queue.filter(item => item !== id)] }),
  toggle: () => set(state => ({ playing: !state.playing })),
  next: () => { const q = get().queue; const i = q.indexOf(get().currentId); const nextId = q[(i + 1) % Math.max(q.length, 1)] ?? tracks[0]!.id; set({ currentId: nextId, elapsed: 0, playing: true }); },
  previous: () => { const q = get().queue; const i = q.indexOf(get().currentId); const id = q[(i - 1 + q.length) % Math.max(q.length, 1)] ?? tracks[0]!.id; set({ currentId: id, elapsed: 0, playing: true }); },
  tick: () => { const current = tracks.find(item => item.id === get().currentId); if (!current || !get().playing) return; if (get().elapsed >= current.duration) get().next(); else set(state => ({ elapsed: state.elapsed + 1 })); },
  toggleFavorite: id => set(state => ({ favorites: state.favorites.includes(id) ? state.favorites.filter(item => item !== id) : [...state.favorites, id] })),
  toggleSidebar: () => set(state => ({ sidebarCollapsed: !state.sidebarCollapsed })),
  setTheme: theme => set({ theme }), setAccent: accent => set({ accent }), setExpanded: expanded => set({ expanded }),
  setQueueOpen: queueOpen => set({ queueOpen }), setLyricsOpen: lyricsOpen => set({ lyricsOpen }), setQuery: query => set({ query }),
  setVolume: volume => set({ volume }), setSpeed: speed => set({ speed }), setViz: viz => set({ viz }),
  enqueue: id => set(state => ({ queue: state.queue.includes(id) ? state.queue : [...state.queue, id] })),
  removeQueued: id => set(state => ({ queue: state.queue.filter(item => item !== id) })), clearQueue: () => set({ queue: [] }),
  createPlaylist: name => set(state => ({ playlists: [...state.playlists, { id: crypto.randomUUID(), name, ids: [] }] })),
  addToPlaylist: (playlistId, trackId) => set(state => ({ playlists: state.playlists.map(p => p.id === playlistId && !p.ids.includes(trackId) ? { ...p, ids: [...p.ids, trackId] } : p) })),
  renamePlaylist: (playlistId, name) => set(state => ({ playlists: state.playlists.map(p => p.id === playlistId ? { ...p, name } : p) })),
  removePlaylist: playlistId => set(state => ({ playlists: state.playlists.filter(p => p.id !== playlistId) })),
  removeFromPlaylist: (playlistId, trackId) => set(state => ({ playlists: state.playlists.map(p => p.id === playlistId ? { ...p, ids: p.ids.filter(id => id !== trackId) } : p) })),
}), { name: 'nasheedlibrary-ui-v1', partialize: state => ({ favorites: state.favorites, theme: state.theme, accent: state.accent, sidebarCollapsed: state.sidebarCollapsed, volume: state.volume, speed: state.speed, viz: state.viz, playlists: state.playlists }) }));
