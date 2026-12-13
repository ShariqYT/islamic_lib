const KEY = 'islamiclib-mobile-listening-stats-v1';
const SESSION_KEY = 'islamiclib-mobile-listening-sessions-v1';
const LIMIT = 500;
const SESSION_LIMIT = 1000;
const SESSION_IDLE_MS = 30 * 60 * 1000;
export type ListeningStat = { id: string; title: string; artist?: string; album?: string; plays: number; seconds: number; completed: number; lastPlayed: number };
type SessionState = { completed: number[]; activeSeconds: number; lastActivity: number };
export function loadStats(): ListeningStat[] {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]');
    if (!Array.isArray(value)) return [];
    return value.filter((item): item is ListeningStat => item && typeof item.id === 'string' && item.id.length > 0 && item.id.length <= 400 && typeof item.title === 'string' && item.title.length <= 300 && (item.artist === undefined || (typeof item.artist === 'string' && item.artist.length <= 300)) && (item.album === undefined || (typeof item.album === 'string' && item.album.length <= 300)) && Number.isFinite(item.plays) && item.plays >= 0 && Number.isFinite(item.seconds) && item.seconds >= 0 && Number.isFinite(item.completed) && item.completed >= 0 && Number.isFinite(item.lastPlayed)).slice(0, LIMIT);
  } catch { return []; }
}
function readSessionState(): SessionState {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(SESSION_KEY) ?? 'null');
    if (!value || typeof value !== 'object') return { completed: [], activeSeconds: 0, lastActivity: 0 };
    const data = value as Partial<SessionState>;
    return {
      completed: Array.isArray(data.completed) ? data.completed.filter((seconds) => Number.isFinite(seconds) && seconds > 0 && seconds <= 86_400).slice(-SESSION_LIMIT) : [],
      activeSeconds: Number.isFinite(data.activeSeconds) && data.activeSeconds! > 0 && data.activeSeconds! <= 86_400 ? data.activeSeconds! : 0,
      lastActivity: Number.isFinite(data.lastActivity) && data.lastActivity! > 0 ? data.lastActivity! : 0,
    };
  } catch { return { completed: [], activeSeconds: 0, lastActivity: 0 }; }
}
export function loadSessionLengths(): number[] {
  const state = readSessionState();
  if (state.activeSeconds > 0 && state.lastActivity > 0 && Date.now() - state.lastActivity > SESSION_IDLE_MS) {
    state.completed = [...state.completed, state.activeSeconds].slice(-SESSION_LIMIT);
    state.activeSeconds = 0;
    try { localStorage.setItem(SESSION_KEY, JSON.stringify(state)); } catch { /* Keep showing the stored session average. */ }
  }
  return [...state.completed, ...(state.activeSeconds > 0 ? [state.activeSeconds] : [])];
}
export class ListeningStats {
  private items = loadStats();
  private sessions = readSessionState();
  private current: { id: string; started: number | null; elapsed: number; completed: boolean } | null = null;
  constructor(private onUpdate: (items: ListeningStat[], saved: boolean, sessionLengths: number[]) => void, private now: () => number = () => performance.now(), private wall: () => number = () => Date.now()) {}
  private save() {
    let saved = true;
    try { localStorage.setItem(KEY, JSON.stringify(this.items)); } catch { saved = false; }
    try { localStorage.setItem(SESSION_KEY, JSON.stringify(this.sessions)); } catch { saved = false; }
    this.onUpdate([...this.items], saved, [...this.sessions.completed, ...(this.sessions.activeSeconds > 0 ? [this.sessions.activeSeconds] : [])]);
  }
  private resumeSession() {
    const wallNow = this.wall();
    if (this.sessions.activeSeconds > 0 && this.sessions.lastActivity > 0 && wallNow - this.sessions.lastActivity > SESSION_IDLE_MS) {
      this.sessions.completed = [...this.sessions.completed, this.sessions.activeSeconds].slice(-SESSION_LIMIT);
      this.sessions.activeSeconds = 0;
    }
    this.sessions.lastActivity = wallNow;
  }
  start(id: string, title: string, artist?: string, album?: string) {
    if (!id || id.length > 400) return;
    this.resumeSession();
    if (this.current?.id !== id) {
      this.finish();
      const existing = this.items.find((item) => item.id === id);
      const stat: ListeningStat = existing ? { ...existing, title: title.slice(0, 300), artist: artist?.slice(0, 300) ?? existing.artist, album: album?.slice(0, 300) ?? existing.album, plays: existing.plays + 1, lastPlayed: this.wall() } : { id, title: title.slice(0, 300), artist: artist?.slice(0, 300), album: album?.slice(0, 300), plays: 1, seconds: 0, completed: 0, lastPlayed: this.wall() };
      this.items = [stat, ...this.items.filter((item) => item.id !== id)].slice(0, LIMIT);
      this.current = { id, started: null, elapsed: 0, completed: false };
      this.save();
    }
    if (this.current.started === null) this.current.started = this.now();
  }
  pause(completed = false) {
    const current = this.current; if (!current) return;
    const now = this.now();
    const added = current.started === null ? 0 : Math.max(0, Math.min(7200 - current.elapsed, (now - current.started) / 1000));
    current.started = null; current.elapsed += added;
    const isNewCompletion = completed && !current.completed;
    current.completed ||= completed;
    this.items = this.items.map((item) => item.id === current.id ? { ...item, seconds: item.seconds + added, completed: item.completed + (isNewCompletion ? 1 : 0) } : item);
    if (added > 0) this.sessions.activeSeconds = Math.min(86_400, this.sessions.activeSeconds + added);
    this.sessions.lastActivity = this.wall();
    if (added > 0 || isNewCompletion) this.save();
  }
  finish(completed = false) { if (this.current) { this.pause(completed); this.current = null; } }
  clear() { this.current = null; this.items = []; this.sessions = { completed: [], activeSeconds: 0, lastActivity: 0 }; this.save(); }
}
