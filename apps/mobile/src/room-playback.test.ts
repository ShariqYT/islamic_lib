import { expect, it } from 'vitest';
import { roomPlaybackAction } from './room-playback';
it('pauses or resumes the active recording and plays a different recording', () => {
  expect(roomPlaybackAction('a', 'a', true)).toBe('pause');
  expect(roomPlaybackAction('a', 'a', false)).toBe('resume');
  expect(roomPlaybackAction('a', 'b', true)).toBe('play');
  expect(roomPlaybackAction(null, 'a', false)).toBe('play');
});
