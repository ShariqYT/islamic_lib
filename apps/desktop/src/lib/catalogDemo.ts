import type { TrackDetail } from "../services/api";

/** Bundled previews only: these identifiers never refer to published catalog items. */
export const CATALOG_DEMO_SLUG = "__islamiclib_catalog_preview__";
const samples = [
  { slug: CATALOG_DEMO_SLUG, title: "A Quiet Moment", image: "catalog-sample.png", mood: "CALM" },
  { slug: `${CATALOG_DEMO_SLUG}-dawn`, title: "First Light", image: "catalog-dawn.png", mood: "FOCUS" },
  { slug: `${CATALOG_DEMO_SLUG}-garden`, title: "In the Garden", image: "catalog-garden.png", mood: "CALM" },
  { slug: `${CATALOG_DEMO_SLUG}-night`, title: "Under the Moon", image: "catalog-night.png", mood: "SLEEP" },
  { slug: `${CATALOG_DEMO_SLUG}-reflection`, title: "A Time for Reflection", image: "catalog-sample.png", mood: "RAMADAN" },
  { slug: `${CATALOG_DEMO_SLUG}-morning`, title: "A Gentle Morning", image: "catalog-dawn.png", mood: "KIDS" },
  { slug: `${CATALOG_DEMO_SLUG}-peace`, title: "A Place of Peace", image: "catalog-garden.png", mood: "FOCUS" },
  { slug: `${CATALOG_DEMO_SLUG}-evening`, title: "Evening Stillness", image: "catalog-night.png", mood: "EID" },
] as const;
export function isCatalogDemo(slug?: string | null): boolean { return samples.some((sample) => sample.slug === slug); }
export function catalogDemoAsset(name: string): string { return new URL(`/demo/${name}`, document.baseURI).href; }
export function catalogDemoDetail(slug = CATALOG_DEMO_SLUG): TrackDetail {
  const sample = samples.find((item) => item.slug === slug);
  if (!sample) throw new Error("Unknown catalog preview recording");
  return {
    id: sample.slug, slug: sample.slug, title: sample.title,
    primaryArtist: { name: "IslamicLib preview", slug: "" },
    album: { title: "Sample collection", slug: "" }, durationSeconds: 16,
    artworkUrl: catalogDemoAsset(sample.image), language: "English", moods: [sample.mood],
    description: "Preview recording, not a published catalog item. Each sample uses the same generated tone; the displayed words are sample text, not sung lyrics.",
    offlineAllowed: false, downloadAllowed: false,
    lyrics: { language: "English", lines: [
      { startMs: 0, text: "A quiet moment begins." },
      { startMs: 4000, text: "Take a breath and listen." },
      { startMs: 8000, text: "Let the words follow the sound." },
      { startMs: 12000, text: "This is sample text for your preview." },
    ] },
  };
}
export function catalogDemoTracks(): TrackDetail[] { return samples.map((sample) => catalogDemoDetail(sample.slug)); }
