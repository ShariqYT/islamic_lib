import { beforeEach, describe, expect, it } from 'vitest';
import { usePlayer } from '../src/stores/player';

const tracks = ['a', 'b', 'c'].map(id => ({ id, title: id, reciter: '', album: '', duration: 60, palette: 'blue', mark: id }));
beforeEach(() => usePlayer.setState({ tracks, queue: [], currentId: '', playing: false, repeatMode: 'off', shuffle: false }));
describe('desktop playback contexts', () => {
  it('replaces the old queue when playing individual tracks', () => {
    usePlayer.getState().play('a');
    usePlayer.getState().play('b');
    expect(usePlayer.getState().queue).toEqual(['b']);
    expect(usePlayer.getState().currentId).toBe('b');
  });
  it('replaces the queue with a collection and starts the selected item in order', () => {
    usePlayer.getState().play('a');
    usePlayer.getState().play('b', ['a', 'b', 'c']);
    expect(usePlayer.getState().queue).toEqual(['a', 'b', 'c']);
    usePlayer.getState().next();
    expect(usePlayer.getState().currentId).toBe('c');
    usePlayer.getState().next();
    expect(usePlayer.getState().playing).toBe(false);
  });
  it('allows selecting a queued track without losing the remaining queue', () => {
    usePlayer.getState().play('a', ['a', 'b', 'c']);
    usePlayer.getState().playQueued('b');
    expect(usePlayer.getState().queue).toEqual(['a', 'b', 'c']);
    expect(usePlayer.getState().currentId).toBe('b');
  });
  it('allows explicit queue additions but clears them on a new single play', () => {
    usePlayer.getState().play('a');
    usePlayer.getState().enqueue('b');
    expect(usePlayer.getState().queue).toEqual(['a', 'b']);
    usePlayer.getState().play('c');
    expect(usePlayer.getState().queue).toEqual(['c']);
  });
  it('ignores missing tracks and does not re-add a cleared queue during rescans', () => {
    usePlayer.getState().play('missing');
    expect(usePlayer.getState().queue).toEqual([]);
    usePlayer.getState().play('a');
    usePlayer.getState().clearQueue();
    usePlayer.getState().setTracks(tracks);
    expect(usePlayer.getState().queue).toEqual([]);
  });
});
