import { beforeEach, describe, expect, it, vi } from 'vitest';
import { clearWebPlayerState, readWebPlayerState, saveWebPlayerState } from './web-player-state';
let data: Record<string, string>;
beforeEach(() => { data = {}; vi.stubGlobal('localStorage', { getItem: (key: string) => data[key] ?? null, setItem: (key: string, value: string) => { data[key] = value; }, removeItem: (key: string) => { delete data[key]; } }); });
describe('web playback persistence', () => {
  it('persists a stable library ID and position, and clears on close', () => {
    expect(saveWebPlayerState({ id: 'track-1', position: 42.5 })).toBe(true);
    expect(readWebPlayerState()).toEqual({ id: 'track-1', position: 42.5 });
    expect(clearWebPlayerState()).toBe(true);
    expect(readWebPlayerState()).toBeNull();
  });
  it('rejects malformed or out-of-bounds positions and handles unavailable storage', () => {
    expect(saveWebPlayerState({ id: '', position: 1 })).toBe(false);
    expect(saveWebPlayerState({ id: 'a', position: Infinity })).toBe(false);
    data['islamiclib-mobile-web-player-v1'] = '{"id":"a","position":-1}';
    expect(readWebPlayerState()).toBeNull();
    vi.stubGlobal('localStorage', { getItem: () => { throw Error(); }, setItem: () => { throw Error(); }, removeItem: () => { throw Error(); } });
    expect(readWebPlayerState()).toBeNull(); expect(clearWebPlayerState()).toBe(false);
  });
});
