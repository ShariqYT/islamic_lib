import type { Track } from '../types';

/** Frontend adapter boundary. Replace demo implementation with Tauri service adapters later. */
export interface PlaybackService {
  readonly mode: 'demo' | 'native';
  play(track: Track): Promise<void>;
  pause(): Promise<void>;
}
export const demoPlaybackService: PlaybackService = {
  mode: 'demo',
  async play() { /* UI-only: deliberately does not output audio. */ },
  async pause() { /* UI-only: deliberately does not output audio. */ },
};
export interface LibraryService { listTracks(): Promise<Track[]> }
export const demoLibraryService: LibraryService = { async listTracks() { const { tracks } = await import('../data/tracks'); return tracks; } };
