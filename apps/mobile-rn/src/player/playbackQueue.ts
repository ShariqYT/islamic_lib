/** Construct a fresh, ordered playback context without retaining a previous queue. */
export function makePlaybackQueue<T>(tracks: readonly T[], startIndex: number): { tracks: T[]; index: number } | null {
  if (!tracks.length) return null;
  const index = Number.isFinite(startIndex) ? Math.max(0, Math.min(Math.floor(startIndex), tracks.length - 1)) : 0;
  return { tracks: [...tracks], index };
}
