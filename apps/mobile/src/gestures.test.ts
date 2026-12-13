import { describe, expect, it } from 'vitest';
import { dismissPlayerSwipe, playerSwipe } from './gestures';
describe('player gestures', () => {
  it('recognizes deliberate player swipes', () => {
    expect(playerSwipe(2, -80)).toBe('open');
    expect(playerSwipe(3, 100)).toBe('close');
    expect(playerSwipe(-90, 5)).toBe('next');
    expect(playerSwipe(90, 5)).toBe('previous');
    expect(dismissPlayerSwipe(4, 100)).toBe(true);
  });
  it('ignores taps, diagonal movements and horizontal dismissals', () => {
    expect(playerSwipe(5, 4)).toBeNull();
    expect(playerSwipe(80, 75)).toBeNull();
    expect(playerSwipe(70, 90)).toBeNull();
    expect(dismissPlayerSwipe(100, 85)).toBe(false);
  });
});
