import { describe, expect, it } from 'vitest';
import { parseSavedState } from './account-player-state';
describe('saved account player state', () => {
  it('accepts no saved state', () => expect(parseSavedState({ state: null })).toBeNull());
  it('reads a saved queue without mutating it', () => { const input = { state: { queue: [{ id: 'a', slug: 'a', title: 'A' }], currentIndex: 0, positionSeconds: 42, updatedAt: 5 } }; expect(parseSavedState(input)).toMatchObject(input.state); expect(input.state.queue).toEqual([{ id: 'a', slug: 'a', title: 'A' }]); });
  it('rejects malformed server responses', () => { expect(() => parseSavedState({ state: { queue: [{}], currentIndex: 0, positionSeconds: 0, updatedAt: 1 } })).toThrow(); expect(() => parseSavedState({})).toThrow(); });
});
