import type { Track } from "../types";

/** Scanner fallback labels aren't useful collection metadata. Preserve real tags. */
export function meaningfulLibraryReciter(value?: string | null): boolean {
  const text = value?.trim().toLowerCase();
  return Boolean(text && !["on this device", "unknown artist", "unknown reciter"].includes(text));
}
export function meaningfulLibraryAlbum(value?: string | null): boolean {
  const text = value?.trim().toLowerCase();
  return Boolean(text && !["local files", "unknown album"].includes(text));
}
export function libraryMetadataColumns(tracks: readonly Track[]) {
  return {
    reciter: tracks.some((track) => meaningfulLibraryReciter(track.reciter)),
    album: tracks.some((track) => meaningfulLibraryAlbum(track.album)),
    category: tracks.some((track) => Boolean(track.genre?.trim() || track.recordingType?.trim())),
  };
}

export type LibrarySort = "title" | "reciter" | "album" | "length";
export function librarySortOptions(metadata: ReturnType<typeof libraryMetadataColumns>) {
  return [
    { value: "title", label: "Sort: Title" },
    ...(metadata.reciter ? [{ value: "reciter", label: "Sort: Reciter" }] : []),
    ...(metadata.album ? [{ value: "album", label: "Sort: Album" }] : []),
    { value: "length", label: "Sort: Duration" },
  ];
}
export function availableLibrarySort(sort: LibrarySort, metadata: ReturnType<typeof libraryMetadataColumns>): LibrarySort {
  if ((sort === "reciter" && !metadata.reciter) || (sort === "album" && !metadata.album)) return "title";
  return sort;
}
