import { invoke } from '@tauri-apps/api/core';

type Payload = { action: 'start' | 'update'; trackId: string | null; sessionId: string; seconds: number; completed: boolean };
type Send = (payload: Payload) => Promise<unknown>;
type Session = { trackId: string; sessionId: string; elapsed: number; startedAt: number | null };
/** Records actual playback transitions. No timer or network polling is used. */
export class AccountHistoryTracker {
  private session: Session | null = null;
  private pending: Promise<unknown> = Promise.resolve();
  constructor(private send: Send, private now: () => number = () => performance.now(), private uuid: () => string = () => crypto.randomUUID(), private onError: () => void = () => {}) {}
  private enqueue(payload: Payload) {
    this.pending = this.pending.catch(() => {}).then(() => this.send(payload)).catch(() => { this.onError(); });
  }
  start(trackId: string) {
    if (this.session?.trackId !== trackId) { this.finish(); this.session = { trackId, sessionId: this.uuid(), elapsed: 0, startedAt: null }; this.enqueue({ action: 'start', trackId, sessionId: this.session.sessionId, seconds: 0, completed: false }); }
    if (this.session.startedAt === null) this.session.startedAt = this.now();
  }
  pause(completed = false) {
    const session = this.session; if (!session) return;
    if (session.startedAt !== null) { session.elapsed = Math.min(7200, session.elapsed + Math.max(0, (this.now() - session.startedAt) / 1000)); session.startedAt = null; }
    this.enqueue({ action: 'update', trackId: null, sessionId: session.sessionId, seconds: session.elapsed, completed });
  }
  finish(completed = false) { if (this.session) { this.pause(completed); this.session = null; } }
  async flush() { await this.pending; }
}
export function createAccountHistoryTracker(onError: () => void) { return new AccountHistoryTracker((payload) => invoke('account_history_write', payload), undefined, undefined, onError); }
