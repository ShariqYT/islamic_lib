export const maxOfflineTrackBytes = 100 * 1024 * 1024;
export const maxOfflineLibraryBytes = 500 * 1024 * 1024;

export function offlineSaveError(sizeBytes: number, currentBytes: number) {
  if (!Number.isSafeInteger(sizeBytes) || sizeBytes <= 0) return "The recording has an invalid file size.";
  if (sizeBytes > maxOfflineTrackBytes) return "This recording is larger than the 100 MB per-track offline limit.";
  if (!Number.isSafeInteger(currentBytes) || currentBytes < 0) return "Offline storage could not be checked.";
  if (currentBytes + sizeBytes > maxOfflineLibraryBytes) return "Offline storage is full (500 MB maximum). Remove a saved recording and try again.";
  return null;
}
