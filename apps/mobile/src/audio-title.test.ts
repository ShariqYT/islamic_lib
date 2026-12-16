import { describe, expect, it } from 'vitest';
import { audioTitle } from './audio-title';
import { recordingTitle } from './library-browse';
import type { LocalRecording } from './library';
describe('audio display titles', () => {
  it('strips only known final audio suffixes, case-insensitively', () => {
    for (const extension of ['mp3', 'FLAC', 'm4a', 'wav', 'opus', 'webm', 'aac', '3gp']) expect(audioTitle(`My.track.${extension}`)).toBe('My.track');
    expect(audioTitle('My.track')).toBe('My.track'); expect(audioTitle('Episode 1.2')).toBe('Episode 1.2'); expect(audioTitle('.mp3')).toBe('Untitled recording');
  });
  it('formats metadata and file-name fallbacks without mutating the recording', () => {
    const track = { name: 'Original.MP3', title: '', id: '1' } as LocalRecording;
    expect(recordingTitle(track)).toBe('Original'); expect(track.name).toBe('Original.MP3');
    expect(recordingTitle({ ...track, title: 'Tag.m4a' })).toBe('Tag');
  });
});
