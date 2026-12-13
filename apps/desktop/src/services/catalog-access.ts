/** Public reads are anonymous in browser previews; account and media routes are not. */
export function isPublicCatalogRead(method: string, path: string): boolean {
  return method.toUpperCase() === "GET" && /^\/api\/catalog\/(?:tracks(?:\?[^#]*)?|tracks\/[^/?]+\/lyrics(?:\?[^#]*)?|trending(?:\?[^#]*)?|new-releases(?:\?[^#]*)?|autoplay(?:\?[^#]*)?|detail\/[^?#]+(?:\?[^#]*)?|public-playlists(?:\/[^/?]+)?(?:\?[^#]*)?)$/.test(path);
}
