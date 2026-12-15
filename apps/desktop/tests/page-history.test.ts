import { describe, expect, it } from 'vitest';
import { createPageHistory } from '../src/lib/pageHistory';

describe('hardware navigation history', () => {
  it('moves back and forward, truncating forward history after new navigation', () => {
    const history = createPageHistory('home');
    history.record('library'); history.record('settings');
    expect(history.move(-1)).toBe('library');
    expect(history.move(-1)).toBe('home');
    expect(history.move(-1)).toBeUndefined();
    expect(history.move(1)).toBe('library');
    history.record('downloads');
    expect(history.move(1)).toBeUndefined();
    expect(history.move(-1)).toBe('library');
  });
  it('bounds entries and ignores duplicate page changes', () => {
    const history = createPageHistory('a', 2);
    history.record('a'); history.record('b'); history.record('c');
    expect(history.move(-1)).toBe('b');
    expect(history.move(-1)).toBeUndefined();
  });
});
