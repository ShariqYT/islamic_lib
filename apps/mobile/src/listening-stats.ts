const KEY = 'islamiclib-mobile-listening-stats-v1';
const LIMIT = 500;
export type ListeningStat = { id: string; title: string; plays: number; seconds: number; completed: number; lastPlayed: number };
export function loadStats(): ListeningStat[] {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]');
    if (!Array.isArray(value)) return [];
    return value.filter((item): item is ListeningStat => item && typeof item.id === 'string' && item.id.length > 0 && item.id.length <= 400 && typeof item.title === 'string' && item.title.length <= 300 && Number.isFinite(item.plays) && item.plays >= 0 && Number.isFinite(item.seconds) && item.seconds >= 0 && Number.isFinite(item.completed) && item.completed >= 0 && Number.isFinite(item.lastPlayed)).slice(0, LIMIT);
  } catch { return []; }
}
export class ListeningStats {
  private items = loadStats();
  private current: { id: string; started: number | null; elapsed: number; completed: boolean } | null = null;
  constructor(private onUpdate: (items: ListeningStat[], saved: boolean) => void, private now: () => number = () => performance.now(), private wall: () => number = () => Date.now()) {}
  private save() {
    let saved = true;
    try { localStorage.setItem(KEY, JSON.stringify(this.items)); } catch { saved = false; }
    this.onUpdate([...this.items], saved);
  }
  start(id: string, title: string) {
    if (!id || id.length > 400) return;
    if (this.current?.id !== id) {
      this.finish();
      const existing = this.items.find((item) => item.id === id);
      const stat: ListeningStat = existing ? { ...existing, title: title.slice(0, 300), plays: existing.plays + 1, lastPlayed: this.wall() } : { id, title: title.slice(0, 300), plays: 1, seconds: 0, completed: 0, lastPlayed: this.wall() };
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
    if (added > 0 || isNewCompletion) this.save();
  }
  finish(completed = false) { if (this.current) { this.pause(completed); this.current = null; } }
  clear() { this.current = null; this.items = []; this.save(); }
}
