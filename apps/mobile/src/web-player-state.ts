/** Only stable library IDs and playback positions are stored; never blob URLs. */
const KEY = 'islamiclib-mobile-web-player-v1';
export type WebPlayerState = { id: string; position: number };
export function readWebPlayerState(): WebPlayerState | null {
  try {
    const data: unknown = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    if (!data || typeof data !== 'object') return null;
    const value = data as Partial<WebPlayerState>;
    if (typeof value.id !== 'string' || !value.id || value.id.length > 400 || typeof value.position !== 'number' || !Number.isFinite(value.position) || value.position < 0 || value.position > 86400) return null;
    return { id: value.id, position: value.position };
  } catch { return null; }
}
export function saveWebPlayerState(value: WebPlayerState): boolean {
  if (!value.id || value.id.length > 400 || !Number.isFinite(value.position) || value.position < 0 || value.position > 86400) return false;
  try { localStorage.setItem(KEY, JSON.stringify({ id: value.id, position: value.position })); return true; } catch { return false; }
}
export function clearWebPlayerState(): boolean { try { localStorage.removeItem(KEY); return true; } catch { return false; } }
