/** ObjectId strings may use either letter case; compare their canonical representation. */
export function playlistContainsTrack(tracks: readonly { track: { toString(): string } }[], trackId: string): boolean {
  const normalized = trackId.toLowerCase();
  return tracks.some(entry => entry.track.toString().toLowerCase() === normalized);
}
