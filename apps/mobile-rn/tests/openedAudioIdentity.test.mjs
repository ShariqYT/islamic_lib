import { describe, it, expect } from 'vitest';
import { sameAudioSource } from '../src/openedAudioIdentity';

describe('opened audio identity', () => {
  it('matches media IDs and exact storage paths', () => {
    expect(sameAudioSource('content://media/external/audio/media/42', 'content://media/external/audio/media/42', 'file:///storage/emulated/0/Music/a.mp3', '42')).toBe(true);
    expect(sameAudioSource('content://com.android.externalstorage.documents/document/primary%3AMusic%2Fa.mp3', 'content://media/external/audio/media/42', 'file:///storage/emulated/0/Music/a.mp3', '42')).toBe(true);
  });
  it('does not match a different file just because its name is the same', () => {
    expect(sameAudioSource('content://com.android.externalstorage.documents/document/primary%3AOther%2Fa.mp3', 'content://media/external/audio/media/42', 'file:///storage/emulated/0/Music/a.mp3', '42')).toBe(false);
    expect(sameAudioSource('content://other/a.mp3', 'content://media/external/audio/media/42', 'file:///storage/emulated/0/Music/a.mp3', '42')).toBe(false);
  });
});
