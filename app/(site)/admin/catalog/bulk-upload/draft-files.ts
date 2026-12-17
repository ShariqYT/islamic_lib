export type SavedFile = { blob: Blob; name: string; lastModified: number };

// Some IndexedDB implementations restore a File as a Blob, losing its name.
export function packFile(file: File): SavedFile {
  return { blob: file, name: file.name, lastModified: file.lastModified };
}

export function unpackFile(saved: SavedFile): File {
  return new File([saved.blob], saved.name, { type: saved.blob.type, lastModified: saved.lastModified });
}
