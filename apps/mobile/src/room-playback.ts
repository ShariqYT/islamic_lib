/** A tap on the active recording controls it instead of restarting it. */
export function roomPlaybackAction(currentId: string | null | undefined, trackId: string, isPlaying: boolean): 'pause' | 'resume' | 'play' {
  return currentId === trackId ? (isPlaying ? 'pause' : 'resume') : 'play';
}
