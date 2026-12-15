import type { TrackDetail } from "../services/api";

/** A bundled, clearly labelled preview; never represents a published catalog item. */
export const CATALOG_DEMO_SLUG = "__islamiclib_catalog_preview__";
export function isCatalogDemo(slug?: string | null): boolean { return slug === CATALOG_DEMO_SLUG; }
export function catalogDemoAsset(name: string): string { return new URL(`/demo/${name}`, document.baseURI).href; }
export function catalogDemoDetail(): TrackDetail {
  return {
    id: CATALOG_DEMO_SLUG,
    slug: CATALOG_DEMO_SLUG,
    title: "A Quiet Moment · Test recording",
    primaryArtist: { name: "IslamicLib sample", slug: "" },
    album: { title: "Catalog preview", slug: "" },
    durationSeconds: 16,
    artworkUrl: catalogDemoAsset("catalog-sample.png"),
    description: "Bundled sample for testing the player and synced lyrics. The audio is a generated tone; the displayed words are sample text, not sung lyrics.",
    offlineAllowed: false,
    downloadAllowed: false,
    lyrics: {
      language: "English",
      lines: [
        { startMs: 0, text: "A quiet moment begins." },
        { startMs: 4000, text: "Take a breath and listen." },
        { startMs: 8000, text: "Let the words follow the sound." },
        { startMs: 12000, text: "This is a sample for your preview." },
      ],
    },
  };
}
