/** Compare only provider identities or complete paths; never match by filename. */
export function sameAudioSource(opened: string, assetUri: string, localUri: string, assetId: string): boolean {
  try {
    const incoming = decodeURIComponent(opened);
    const mediaId = incoming.match(/^content:\/\/media\/[^/]+\/audio\/media\/(\d+)$/i)?.[1];
    if (mediaId && mediaId === assetId) return true;
    if (incoming === decodeURIComponent(assetUri) || incoming === decodeURIComponent(localUri)) return true;
    // ExternalStorageProvider document IDs can describe the same primary-storage
    // path as MediaLibrary's file:// URI. Match the full relative path only.
    const documentPath = incoming.match(/\/(?:document|tree)\/primary:([^?]+)$/i)?.[1];
    const localPath = decodeURIComponent(localUri).match(/^file:\/\/\/storage\/emulated\/0\/(.+)$/i)?.[1];
    return !!documentPath && !!localPath && documentPath === localPath;
  } catch { return false; }
}
