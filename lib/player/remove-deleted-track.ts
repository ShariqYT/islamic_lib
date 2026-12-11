/** Keep the current item and position stable when a deleted recording is removed from a queue. */
export function removeDeletedTrackFromQueue<T extends { toString(): string }>(tracks: T[], currentIndex: number, deletedId: string) {
  const currentRemoved = tracks[currentIndex]?.toString() === deletedId;
  const remaining = tracks.filter(track => track.toString() !== deletedId);
  const index = Math.min(tracks.slice(0, currentIndex).filter(track => track.toString() !== deletedId).length, Math.max(0, remaining.length - 1));
  return { tracks: remaining, currentIndex: index, currentRemoved };
}
